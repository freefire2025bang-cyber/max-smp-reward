import {useEffect,useMemo,useState} from 'react';
import {Coins,Gift,ShoppingBag,LayoutDashboard,History,ShieldCheck,LogOut,RefreshCw,Plus,Check,X,UserRound,ExternalLink,Ticket,Users,Package,Search,Trash2,Power,Edit3} from 'lucide-react';

const api=async(url,opt={})=>{
  const r=await fetch(url,{credentials:'include',...opt});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(d.error||'Request failed');
  return d;
};
const fmt=n=>Number(n||0).toLocaleString();

export default function App(){
  const [user,S]=useState(null),[page,P]=useState('Dashboard'),[mode,M]=useState('login');
  const [name,N]=useState(''),[pass,W]=useState(''),[err,E]=useState(''),[msg,G]=useState('');
  const [items,I]=useState([]),[ads,A]=useState([]),[tx,T]=useState([]),[adm,D]=useState(null);
  const [tab,B]=useState('orders');
  const [ad,F]=useState({name:'',url:'',description:'',reward:10});
  const [item,J]=useState({name:'',description:'',price:100,image:null});
  const [editing,SE]=useState(null);
  const [gift,SG]=useState({username:'',amount:100}),[playerSearch,SPS]=useState('');
  const [redeemForm,SRF]=useState({code:'',reward:100,maxUses:10});
  const [playerCode,SPC]=useState('');

  async function load(){
    const [me,it,adData,history]=await Promise.all([api('/api/me'),api('/api/items'),api('/api/ads'),api('/api/tx')]);
    S(me.user);I(it.items);A(adData.ads);T(history.tx);
    if(me.user.role==='admin')D(await api('/api/admin'));
  }
  useEffect(()=>{api('/api/me').then(x=>S(x.user)).catch(()=>{});},[]);
  useEffect(()=>{if(user)load().catch(e=>E(e.message));},[user?.id]);

  async function submit(e){
    e.preventDefault();E('');G('');
    try{
      const d=await api('/api/'+mode,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:name,password:pass})});
      S(d.user);P('Dashboard');W('');
    }catch(e){E(e.message);}
  }
  async function act(url,opt={}){
    E('');G('');
    try{await api(url,opt);G('Saved successfully.');await load();}
    catch(e){E(e.message);}
  }
  async function buy(i){await act('/api/buy/'+i.id,{method:'POST'});}
  async function claim(a){
    window.open(a.url,'_blank','noopener,noreferrer');
    await act('/api/claim/'+a.id,{method:'POST'});
  }
  async function addItem(e){
    e.preventDefault();const f=new FormData();
    Object.entries(item).forEach(([k,v])=>v!==null&&f.append(k,v));
    await act('/api/admin/item',{method:'POST',body:f});
    J({name:'',description:'',price:100,image:null});
    e.target.reset();
  }
  async function saveItem(e){
    e.preventDefault();const f=new FormData();
    f.append('name',editing.name);f.append('description',editing.description);f.append('price',editing.price);
    if(editing.image)f.append('image',editing.image);
    await act('/api/admin/item/'+editing.id,{method:'PATCH',body:f});SE(null);
  }
  async function addAd(e){
    e.preventDefault();
    await act('/api/admin/ad',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(ad)});
    F({name:'',url:'',description:'',reward:10});e.target.reset();
  }
  async function sendGift(e){
    e.preventDefault();
    await act('/api/admin/gift',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(gift)});
    SG({username:'',amount:100});
  }
  async function createCode(e){
    e.preventDefault();
    await act('/api/admin/redeem-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(redeemForm)});
    SRF({code:'',reward:100,maxUses:10});e.target.reset();
  }
  async function redeem(e){
    e.preventDefault();E('');G('');
    try{const d=await api('/api/redeem',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:playerCode})});G('Redeemed successfully! You received '+fmt(d.reward)+' coins.');SPC('');await load();}
    catch(e){E(e.message);}
  }

  if(!user)return <div className="login">
    <header className="logo"><b>M</b> MAX SMP <em>REWARD</em></header>
    <section className="loginbox"><span className="tag">OFFICIAL MEMBER PORTAL</span>
      <h1>{mode==='login'?'Welcome Back':'Create Account'}</h1>
      <p>Earn coins. Shop rewards. Be part of MAX SMP.</p>
      <div className="switch"><button onClick={()=>M('login')} className={mode==='login'?'sel':''}>Login</button><button onClick={()=>M('register')} className={mode==='register'?'sel':''}>Register</button></div>
      <form onSubmit={submit}><label>Minecraft Username</label><input value={name} onChange={e=>N(e.target.value)} minLength="3" maxLength="16" required/>
        <label>Password</label><input type="password" value={pass} onChange={e=>W(e.target.value)} minLength="8" required/>
        {err&&<p className="error">{err}</p>}<button className="primary">{mode==='login'?'LOGIN TO ACCOUNT':'CREATE ACCOUNT'}</button>
      </form><small>Use a separate MAX SMP Reward password, not your Microsoft password.</small>
    </section>
  </div>;

  const nav=[['Dashboard',LayoutDashboard],['Claim Reward',Gift],['Buy Items',ShoppingBag],['Redeem Code',Ticket],['Transactions',History],...(user.role==='admin'?[['Admin Panel',ShieldCheck]]:[])];
  const filteredPlayers=(adm?.users||[]).filter(u=>u.username.toLowerCase().includes(playerSearch.toLowerCase()));

  return <div className="layout">
    <aside><div className="logo"><b>M</b> MAX SMP <em>REWARD</em></div><small>MEMBER MENU</small>
      {nav.map(([n,Icon])=><button key={n} className={page===n?'active':''} onClick={()=>P(n)}><Icon size={18}/>{n}</button>)}
      <div className="spacer"/><button onClick={async()=>{await api('/api/logout',{method:'POST'});S(null);D(null);}}><LogOut/> Logout</button>
    </aside>
    <main><header><div><small>MAX SMP MEMBER AREA</small><h2>{page}</h2></div>
      <div className="balance"><Coins/> {fmt(user.coins)} COINS</div>
      <button className="refresh" onClick={()=>load()}><RefreshCw/></button>
      <button className="user" onClick={()=>P('Profile')}><UserRound/>{user.username}</button>
    </header>
    <section className="content">
      {err&&<p className="error">{err}</p>}{msg&&<p className="success">{msg}</p>}
      {page==='Dashboard'&&<><div className="hero"><span className="tag">WELCOME BACK</span><h1>{user.username}</h1><p>Your MAX SMP rewards at a glance.</p></div>
        <div className="stats"><article><Coins/>COIN BALANCE<h2>{fmt(user.coins)}</h2></article><article><History/>TRANSACTIONS<h2>{tx.length}</h2></article><article><Gift/>PENDING<h2>{tx.filter(x=>x.status==='pending').length}</h2></article></div><Transactions tx={tx}/></>}
      {page==='Profile'&&<><h1>Player Profile</h1><div className="hero"><span className="tag">MINECRAFT PLAYER</span><h1>{user.username}</h1><p>{fmt(user.coins)} available coins</p></div>
        <div className="stats"><article>COINS CLAIMED<h2>{fmt(tx.filter(x=>x.type==='claim'&&x.status==='confirmed').reduce((s,x)=>s+x.coins,0))}</h2></article><article>COINS SPENT<h2>{fmt(-tx.filter(x=>x.type==='purchase').reduce((s,x)=>s+x.coins,0))}</h2></article></div></>}
      {page==='Claim Reward'&&<><h1>Claim Reward</h1><p className="muted">Open an ad and submit a claim. Admin approval is required before coins are credited.</p>
        <div className="grid">{ads.map(a=><article className="tile" key={a.id}><div className="adpic"><Gift/></div><h3>{a.name}</h3><p>{a.description}</p><b>+{fmt(a.reward)} COINS</b><button className="primary" onClick={()=>claim(a)}>Open Ad & Claim <ExternalLink size={15}/></button></article>)}</div></>}
      {page==='Buy Items'&&<><h1>Buy Items</h1><div className="grid">{items.map(i=><article className="tile" key={i.id}><img src={i.image} alt={i.name}/><h3>{i.name}</h3><p>{i.description}</p><b>{fmt(i.price)} COINS</b><button className="primary" onClick={()=>buy(i)}>Buy Now</button></article>)}</div></>}
      {page==='Redeem Code'&&<><h1>Redeem Code</h1><p className="muted">Enter a code shared by the MAX SMP team. Each code can be redeemed once per player and has a limited number of uses.</p>
        <form className="adminform redeem-form" onSubmit={redeem}><label>Redeem Code</label><input value={playerCode} onChange={e=>SPC(e.target.value.toUpperCase())} placeholder="ENTER-CODE" required maxLength="32"/><button className="primary"><Ticket size={17}/> Redeem Coins</button></form></>}
      {page==='Transactions'&&<Transactions tx={tx}/>}
      {page==='Admin Panel'&&user.role==='admin'&&<><h1>Admin Control Panel</h1>
        <div className="switch admin-tabs">{[['orders','Transactions'],['gift','Gift Coins'],['items','Items'],['ads','Ads'],['codes','Redeem Codes'],['players','Players']].map(([v,l])=><button key={v} className={tab===v?'sel':''} onClick={()=>B(v)}>{l}</button>)}</div>
        {tab==='orders'&&<AdminRows rows={adm?.tx||[]} refresh={load}/>}
        {tab==='gift'&&<><form className="adminform" onSubmit={sendGift}><h2><Gift size={19}/> Gift Coins</h2><p className="muted">Select a player and send coins directly to their account.</p>
          <label>Search Minecraft Username</label><input value={playerSearch} onChange={e=>SPS(e.target.value)} placeholder="Search player..."/>
          <label>Select Player</label><select required value={gift.username} onChange={e=>SG({...gift,username:e.target.value})}><option value="">Choose a player</option>{filteredPlayers.map(u=><option key={u.id} value={u.username}>{u.username} — {fmt(u.coins)} coins</option>)}</select>
          <label>Coin Amount</label><input type="number" min="1" step="1" required value={gift.amount} onChange={e=>SG({...gift,amount:e.target.value})}/>
          <button className="primary"><Plus/> Send Gift Coins</button></form>
          <section className="box"><h2>Gift History</h2>{(adm?.giftHistory||[]).length?(adm.giftHistory).map(g=><div className="row" key={g.id}><span>{g.username}<small>Sent by {g.adminUsername} · {new Date(g.created).toLocaleString()}</small></span><b>+{fmt(g.amount)} coins</b></div>):<p className="muted">No gifts sent yet.</p>}</section></>}
        {tab==='items'&&<><form className="adminform" onSubmit={addItem}><h2><Plus size={19}/> Add Item</h2><label>Image</label><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" required onChange={e=>J({...item,image:e.target.files[0]})}/><label>Name</label><input required value={item.name} onChange={e=>J({...item,name:e.target.value})}/><label>Description</label><input value={item.description} onChange={e=>J({...item,description:e.target.value})}/><label>Coin Price</label><input type="number" min="1" step="1" value={item.price} onChange={e=>J({...item,price:e.target.value})}/><button className="primary"><Plus/> Add Item</button></form>
          <section className="box"><h2>Manage Items</h2>{(adm?.items||[]).length?(adm.items).map(i=><div className="manage-item" key={i.id}>{i.image&&<img src={i.image} alt={i.name}/>}<div className="manage-info"><b>{i.name}</b><small>{fmt(i.price)} coins · {i.active?'Available':'Disabled'}</small></div><button title="Edit" onClick={()=>SE({...i,image:null})}><Edit3 size={16}/></button><button title={i.active?'Disable':'Enable'} onClick={()=>act('/api/admin/item/'+i.id+'/toggle',{method:'PATCH'})}><Power size={16}/></button><button className="danger-btn" title="Delete permanently" onClick={()=>{if(confirm('Permanently delete '+i.name+'?'))act('/api/admin/item/'+i.id,{method:'DELETE'});}}><Trash2 size={16}/></button></div>):<p className="muted">No items added yet.</p>}</section>
          {editing&&<form className="adminform" onSubmit={saveItem}><h2>Edit Item: {editing.name}</h2><label>Replace Image (optional)</label><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>SE({...editing,image:e.target.files[0]})}/><label>Name</label><input required value={editing.name} onChange={e=>SE({...editing,name:e.target.value})}/><label>Description</label><input value={editing.description||''} onChange={e=>SE({...editing,description:e.target.value})}/><label>Coin Price</label><input type="number" min="1" step="1" required value={editing.price} onChange={e=>SE({...editing,price:e.target.value})}/><button className="primary">Save Changes</button> <button type="button" className="secondary" onClick={()=>SE(null)}>Cancel</button></form>}</>}
        {tab==='ads'&&<><form className="adminform" onSubmit={addAd}><h2><Plus size={19}/> Add Ad</h2><label>Ad Name</label><input required value={ad.name} onChange={e=>F({...ad,name:e.target.value})}/><label>Ad URL</label><input type="url" required value={ad.url} onChange={e=>F({...ad,url:e.target.value})}/><label>Description</label><input value={ad.description} onChange={e=>F({...ad,description:e.target.value})}/><label>Reward Coins</label><input type="number" min="1" step="1" value={ad.reward} onChange={e=>F({...ad,reward:e.target.value})}/><button className="primary"><Plus/> Add Ad</button></form>
          <section className="box"><h2>Manage Ads</h2>{(adm?.ads||[]).map(a=><div className="row" key={a.id}><span>{a.name}<small>+{fmt(a.reward)} coins · {a.active?'Enabled':'Disabled'}</small></span><button onClick={()=>act('/api/admin/ad/'+a.id,{method:'PATCH'})}>{a.active?'Disable':'Enable'}</button><button className="danger-btn" onClick={()=>{if(confirm('Delete this ad?'))act('/api/admin/ad/'+a.id,{method:'DELETE'});}}><Trash2 size={15}/></button></div>)}</section></>}
        {tab==='codes'&&<><form className="adminform" onSubmit={createCode}><h2><Ticket size={19}/> Create Redeem Code</h2><label>Custom Code</label><input required minLength="3" maxLength="32" value={redeemForm.code} onChange={e=>SRF({...redeemForm,code:e.target.value.toUpperCase()})} placeholder="MAX-SUMMER-2026"/><label>Coins per Player</label><input type="number" min="1" step="1" required value={redeemForm.reward} onChange={e=>SRF({...redeemForm,reward:e.target.value})}/><label>Maximum Players (Usage Limit)</label><input type="number" min="1" step="1" required value={redeemForm.maxUses} onChange={e=>SRF({...redeemForm,maxUses:e.target.value})}/><button className="primary"><Plus/> Create Code</button></form>
          <section className="box"><h2>Redeem Codes · Used / Remaining</h2>{(adm?.redeemCodes||[]).length?adm.redeemCodes.map(c=><div className="row code-row" key={c.id}><span><b>{c.code}</b><small>{fmt(c.reward)} coins per player · {c.active?'Enabled':'Disabled'} · {c.used}/{c.maxUses} used · {c.remaining} remaining</small></span><button onClick={()=>act('/api/admin/redeem-code/'+c.id+'/toggle',{method:'PATCH'})}>{c.active?'Disable':'Enable'}</button><button className="danger-btn" onClick={()=>{if(confirm('Delete this code and its redemption records?'))act('/api/admin/redeem-code/'+c.id,{method:'DELETE'});}}><Trash2 size={15}/></button></div>):<p className="muted">No redeem codes created yet.</p>}</section>
          <section className="box"><h2>Redemption History</h2>{(adm?.redemptions||[]).length?adm.redemptions.map(r=><div className="row" key={r.id}><span>{r.username}<small>{r.code} · {new Date(r.created).toLocaleString()}</small></span><b>+{fmt(r.reward)} coins</b></div>):<p className="muted">No redemptions yet.</p>}</section></>}
        {tab==='players'&&<section className="box"><h2><Users size={19}/> Players</h2>{(adm?.users||[]).map(u=><div className="row" key={u.id}><span>{u.username}</span><b>{fmt(u.coins)} coins</b></div>)}</section>}
      </>}
    </section></main>
  </div>;
}

function Transactions({tx}){
  return <section className="box"><h2>Transactions</h2>{tx.length?tx.map(t=><div className="row" key={t.id}><span>{t.label}<small>{new Date(t.created).toLocaleString()}</small></span><b>{t.coins>0?'+':''}{fmt(t.coins)} coins</b><i className={t.status}>{t.status}</i></div>):<p className="muted">No transactions yet.</p>}</section>;
}
function AdminRows({rows,refresh}){
  async function go(id,action){try{await api('/api/admin/tx/'+id+'/'+action,{method:'POST'});await refresh();}catch(e){alert(e.message);}}
  return <section className="box"><h2>Pending / Recent Requests</h2>{rows.length?rows.map(t=><div className="row" key={t.id}><span>{t.username} — {t.label}<small>{t.type}</small></span><b>{t.coins} coins</b><i className={t.status}>{t.status}</i>{t.status==='pending'&&<><button onClick={()=>go(t.id,'approve')}><Check/></button><button onClick={()=>go(t.id,'reject')}><X/></button></>}</div>):<p>No transactions yet.</p>}</section>;
}
