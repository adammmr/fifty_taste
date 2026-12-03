/* Fifty Taste API client: bearer auth, refresh, tenant context and Socket.IO. */
(function(){
  'use strict';
  const API='/api/v1', K={access:'ft.accessToken',refresh:'ft.refreshToken',user:'ft.user',context:'ft.context',branch:'ft.branch'};
  const read=k=>localStorage.getItem(K[k]);
  const write=(k,v)=>v==null?localStorage.removeItem(K[k]):localStorage.setItem(K[k],typeof v==='string'?v:JSON.stringify(v));
  const parse=k=>{try{return JSON.parse(read(k)||'null')}catch{return null}};
  let refreshing=null;
  async function raw(path,options={}){
    const headers={'Content-Type':'application/json',...(options.headers||{})};
    if(options.auth!==false&&read('access'))headers.Authorization='Bearer '+read('access');
    const res=await fetch(API+path,{...options,headers,body:options.body&&typeof options.body!=='string'?JSON.stringify(options.body):options.body});
    const data=await res.json().catch(()=>({success:false,message:'The server returned an unreadable response.'}));
    if(!res.ok){const e=new Error(data.message||`Request failed (${res.status})`);e.status=res.status;e.code=data.code||data.error?.code;e.data=data;throw e;}
    return data;
  }
  async function request(path,options={}){
    try{return await raw(path,options)}catch(e){
      if(e.status===401&&!options.noRefresh&&read('refresh')&&!['/auth/login','/auth/register','/auth/refresh','/auth/forgot-password','/auth/reset-password'].includes(path)){
        if(!refreshing)refreshing=raw('/auth/refresh',{method:'POST',auth:false,body:{refreshToken:read('refresh')}}).then(r=>{write('access',r.data.accessToken);write('refresh',r.data.refreshToken);return r}).catch(err=>{clear();throw err}).finally(()=>refreshing=null);
        await refreshing;return raw(path,{...options,noRefresh:true});
      }
      throw e;
    }
  }
  function clear(){Object.values(K).forEach(k=>localStorage.removeItem(k));}
  async function login(email,password){
    const r=await raw('/auth/login',{method:'POST',auth:false,body:{email,password}}),d=r.data;
    write('access',d.accessToken);write('refresh',d.refreshToken);write('user',d.user);
    if(!d.context){write('context',null);return {...d,noContext:true};}
    write('context',d.context);return d;
  }
  async function logout(){try{if(read('refresh'))await raw('/auth/logout',{method:'POST',body:{refreshToken:read('refresh')}})}catch{}clear();location.href='login.html';}
  const api={API,K,read,write,parse,clear,request,get:(p)=>request(p),post:(p,b)=>request(p,{method:'POST',body:b}),patch:(p,b)=>request(p,{method:'PATCH',body:b}),del:(p)=>request(p,{method:'DELETE'}),login,logout,
    async current(){return (await request('/auth/me')).data},
    async switchBranch(id){write('branch',id);return id},
    socket(){if(!window.io)return null;return window.io({auth:{token:read('access')},transports:['websocket','polling']});}
  };
  window.FTAPI=api;
})();
