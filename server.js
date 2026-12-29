import express from 'express';
import session from 'express-session';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const app=express();
const file=path.join(root,'server/data.json');
const up=path.join(root,'server/uploads');
fs.mkdirSync(up,{recursive:true});

let db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{users:[],items:[],ads:[],tx:[],giftHistory:[],redeemCodes:[],redemptions:[]};
for (const key of ['users','items','ads','tx','giftHistory','redeemCodes','redemptions']) {
  if (!Array.isArray(db[key])) db[key]=[];
}
const save=()=>fs.writeFileSync(file,JSON.stringify(db,null,2));
const id=()=>crypto.randomUUID();
const safe=u=>({id:u.id,username:u.username,role:u.role,coins:u.coins});
const me=req=>db.users.find(x=>x.id===req.session.uid);
const auth=(req,res,next)=>me(req)?next():res.status(401).json({error:'Please log in.'});
const admin=(req,res,next)=>me(req)?.role==='admin'?next():res.status(403).json({error:'Admin only.'});
const validCoins=n=>Number.isSafeInteger(n)&&n>0;

app.use(express.json({limit:'1mb'}));
app.use('/uploads',express.static(up));
app.use(session({
  secret:process.env.SESSION_SECRET||'development-secret-change-before-deploy',
  resave:false,saveUninitialized:false,
  cookie:{httpOnly:true,sameSite:'lax',maxAge:604800000}
}));

const upload=multer({
  storage:multer.diskStorage({
    destination:up,
    filename:(_r,f,cb)=>cb(null,Date.now()+'-'+crypto.randomBytes(4).toString('hex')+path.extname(f.originalname).toLowerCase())
  }),
  limits:{fileSize:3*1024*1024},
  fileFilter:(_r,f,cb)=>cb(null,['image/png','image/jpeg','image/webp','image/gif'].includes(f.mimetype))
});

if(!db.users.some(x=>x.role==='admin')){
  db.users.push({
    id:id(),username:process.env.ADMIN_USERNAME||'maxadmin',
    hash:await bcrypt.hash(process.env.ADMIN_PASSWORD||'ChangeThisAdminPassword123!',12),
    role:'admin',coins:0
  });
  save();
  console.log('Default admin: maxadmin / ChangeThisAdminPassword123! (change before deployment)');
}

app.post('/api/register',async(req,res)=>{
  const username=String(req.body.username||'').trim();
  const password=String(req.body.password||'');
  if(!/^[A-Za-z0-9_]{3,16}$/.test(username)||password.length<8)
    return res.status(400).json({error:'Username: 3-16 letters/numbers/_. Password: at least 8 characters.'});
  if(db.users.some(x=>x.username.toLowerCase()===username.toLowerCase()))
    return res.status(409).json({error:'Username already exists.'});
  const u={id:id(),username,hash:await bcrypt.hash(password,12),role:'member',coins:0};
  db.users.push(u);save();req.session.uid=u.id;res.json({user:safe(u)});
});
app.post('/api/login',async(req,res)=>{
  const u=db.users.find(x=>x.username.toLowerCase()===String(req.body.username||'').toLowerCase());
  if(!u||!await bcrypt.compare(String(req.body.password||''),u.hash))
    return res.status(401).json({error:'Incorrect username or password.'});
  req.session.uid=u.id;res.json({user:safe(u)});
});
app.post('/api/logout',(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get('/api/me',auth,(req,res)=>res.json({user:safe(me(req))}));

app.get('/api/items',auth,(_q,res)=>res.json({items:db.items.filter(x=>x.active)}));
app.get('/api/ads',auth,(_q,res)=>res.json({ads:db.ads.filter(x=>x.active)}));
app.get('/api/tx',auth,(req,res)=>res.json({tx:db.tx.filter(x=>x.uid===req.session.uid).reverse()}));
app.post('/api/buy/:id',auth,(req,res)=>{
  const u=me(req),item= db.items.find(x=>x.id===req.params.id&&x.active);
  if(!item)return res.status(404).json({error:'Item not found or unavailable.'});
  if(u.coins<item.price)return res.status(400).json({error:'Not enough coins.'});
  u.coins-=item.price;
  db.tx.push({id:id(),uid:u.id,type:'purchase',label:item.name,coins:-item.price,status:'pending',created:Date.now()});
  save();res.json({user:safe(u)});
});
app.post('/api/claim/:id',auth,(req,res)=>{
  const ad=db.ads.find(x=>x.id===req.params.id&&x.active);
  if(!ad)return res.status(404).json({error:'Ad not found.'});
  db.tx.push({id:id(),uid:req.session.uid,type:'claim',label:ad.name,coins:ad.reward,status:'pending',created:Date.now()});
  save();res.json({ok:true});
});

app.get('/api/admin',auth,admin,(_q,res)=>{
  res.json({
    users:db.users.filter(x=>x.role==='member').map(safe),
    items:db.items,ads:db.ads,
    tx:db.tx.map(t=>({...t,username:db.users.find(u=>u.id===t.uid)?.username||'Unknown'})).reverse(),
    giftHistory:db.giftHistory.map(g=>({...g,adminUsername:db.users.find(u=>u.id===g.adminUid)?.username||'Admin'})).reverse(),
    redeemCodes:db.redeemCodes.map(c=>({
      ...c,
      used:db.redemptions.filter(r=>r.codeId===c.id).length,
      remaining:Math.max(0,c.maxUses-db.redemptions.filter(r=>r.codeId===c.id).length)
    })),
    redemptions:db.redemptions.map(r=>({...r,username:db.users.find(u=>u.id===r.uid)?.username||'Unknown',code:r.codeText||db.redeemCodes.find(c=>c.id===r.codeId)?.code||'Deleted code'})).reverse()
  });
});

// Admin: send coins directly to an existing player and keep an audit record.
app.post('/api/admin/gift',auth,admin,(req,res)=>{
  const username=String(req.body.username||'').trim();
  const amount=Number(req.body.amount);
  const player=db.users.find(u=>u.role==='member'&&u.username.toLowerCase()===username.toLowerCase());
  if(!player)return res.status(404).json({error:'Player not found. Check the Minecraft username.'});
  if(!validCoins(amount))return res.status(400).json({error:'Enter a whole coin amount greater than 0.'});
  player.coins+=amount;
  db.giftHistory.push({id:id(),uid:player.id,adminUid:me(req).id,username:player.username,amount,created:Date.now()});
  db.tx.push({id:id(),uid:player.id,type:'gift',label:'Admin Gift',coins:amount,status:'confirmed',created:Date.now()});
  save();res.json({ok:true,user:safe(player)});
});

// Admin: create, edit, enable/disable, or permanently delete shop items.
app.post('/api/admin/item',auth,admin,upload.single('image'),(req,res)=>{
  const price=Number(req.body.price),name=String(req.body.name||'').trim();
  if(!name||!validCoins(price)||!req.file)return res.status(400).json({error:'Add an image, item name and valid whole coin price.'});
  db.items.push({id:id(),name,description:String(req.body.description||''),price,image:'/uploads/'+req.file.filename,active:true});
  save();res.json({ok:true});
});
app.patch('/api/admin/item/:id',auth,admin,upload.single('image'),(req,res)=>{
  const item=db.items.find(x=>x.id===req.params.id);
  if(!item)return res.status(404).json({error:'Item not found.'});
  const name=String(req.body.name??item.name).trim();
  const price=Number(req.body.price??item.price);
  if(!name||!validCoins(price))return res.status(400).json({error:'Enter a name and a whole coin price greater than 0.'});
  item.name=name;item.description=String(req.body.description??item.description);item.price=price;
  if(req.file)item.image='/uploads/'+req.file.filename;
  save();res.json({ok:true});
});
app.patch('/api/admin/item/:id/toggle',auth,admin,(req,res)=>{
  const item=db.items.find(x=>x.id===req.params.id);
  if(!item)return res.status(404).json({error:'Item not found.'});
  item.active=!item.active;save();res.json({ok:true,active:item.active});
});
app.delete('/api/admin/item/:id',auth,admin,(req,res)=>{
  const index=db.items.findIndex(x=>x.id===req.params.id);
  if(index<0)return res.status(404).json({error:'Item not found.'});
  db.items.splice(index,1);save();res.json({ok:true});
});

app.post('/api/admin/ad',auth,admin,(req,res)=>{
  const {name,url,description}=req.body,reward=Number(req.body.reward);
  try{if(!['http:','https:'].includes(new URL(url).protocol))throw new Error();}
  catch{return res.status(400).json({error:'Enter a valid http/https URL.'});}
  if(!String(name||'').trim()||!validCoins(reward))return res.status(400).json({error:'Enter ad name and valid reward coins.'});
  db.ads.push({id:id(),name:String(name).trim(),url,description:String(description||''),reward,active:true});
  save();res.json({ok:true});
});
app.patch('/api/admin/ad/:id',auth,admin,(req,res)=>{
  const ad=db.ads.find(x=>x.id===req.params.id);
  if(!ad)return res.status(404).json({error:'Ad not found.'});
  ad.active=!ad.active;save();res.json({ok:true,active:ad.active});
});
app.delete('/api/admin/ad/:id',auth,admin,(req,res)=>{
  const index=db.ads.findIndex(x=>x.id===req.params.id);
  if(index<0)return res.status(404).json({error:'Ad not found.'});
  db.ads.splice(index,1);save();res.json({ok:true});
});

// Admin: redeem-code management.
app.post('/api/admin/redeem-code',auth,admin,(req,res)=>{
  const code=String(req.body.code||'').trim().toUpperCase();
  const reward=Number(req.body.reward),maxUses=Number(req.body.maxUses);
  if(!/^[A-Z0-9_-]{3,32}$/.test(code))return res.status(400).json({error:'Code must be 3-32 characters (letters, numbers, _ or -).'});
  if(db.redeemCodes.some(c=>c.code===code))return res.status(409).json({error:'This redeem code already exists.'});
  if(!validCoins(reward)||!Number.isSafeInteger(maxUses)||maxUses<1)return res.status(400).json({error:'Enter a valid reward and player usage limit.'});
  db.redeemCodes.push({id:id(),code,reward,maxUses,active:true,created:Date.now()});
  save();res.json({ok:true});
});
app.patch('/api/admin/redeem-code/:id/toggle',auth,admin,(req,res)=>{
  const code=db.redeemCodes.find(c=>c.id===req.params.id);
  if(!code)return res.status(404).json({error:'Redeem code not found.'});
  code.active=!code.active;save();res.json({ok:true,active:code.active});
});
app.delete('/api/admin/redeem-code/:id',auth,admin,(req,res)=>{
  const index=db.redeemCodes.findIndex(c=>c.id===req.params.id);
  if(index<0)return res.status(404).json({error:'Redeem code not found.'});
  db.redeemCodes.splice(index,1);
  save();res.json({ok:true});
});
app.post('/api/redeem',auth,(req,res)=>{
  const codeText=String(req.body.code||'').trim().toUpperCase();
  const code=db.redeemCodes.find(c=>c.code===codeText);
  if(!code||!code.active)return res.status(404).json({error:'Code is invalid or disabled.'});
  const uid=req.session.uid;
  if(db.redemptions.some(r=>r.codeId===code.id&&r.uid===uid))return res.status(409).json({error:'You have already redeemed this code.'});
  const used=db.redemptions.filter(r=>r.codeId===code.id).length;
  if(used>=code.maxUses)return res.status(409).json({error:'This redeem code has reached its player limit.'});
  const player=me(req);
  player.coins+=code.reward;
  db.redemptions.push({id:id(),codeId:code.id,codeText:code.code,uid,username:player.username,reward:code.reward,created:Date.now()});
  db.tx.push({id:id(),uid,type:'redeem',label:'Redeem: '+code.code,coins:code.reward,status:'confirmed',created:Date.now()});
  save();res.json({ok:true,coins:player.coins,reward:code.reward});
});

app.post('/api/admin/tx/:id/:action',auth,admin,(req,res)=>{
  const t=db.tx.find(x=>x.id===req.params.id);
  if(!t||t.status!=='pending')return res.status(400).json({error:'Request not pending.'});
  const player=db.users.find(u=>u.id===t.uid);
  if(!player)return res.status(404).json({error:'Player not found.'});
  if(req.params.action==='approve'){
    if(t.type==='claim')player.coins+=t.coins;
    t.status='confirmed';
  }else if(req.params.action==='reject'){
    if(t.type==='purchase')player.coins+=Math.abs(t.coins);
    t.status='rejected';
  }else return res.status(400).json({error:'Unknown action.'});
  save();res.json({ok:true});
});

if(process.env.NODE_ENV==='production'){
  app.use(express.static(path.join(root,'dist')));
  app.get('*',(_q,res)=>res.sendFile(path.join(root,'dist/index.html')));
}
app.listen(Number(process.env.PORT)||3001,()=>console.log('MAX SMP API: http://localhost:'+(Number(process.env.PORT)||3001)));
