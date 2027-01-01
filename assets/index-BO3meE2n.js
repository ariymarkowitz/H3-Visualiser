(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))i(s);new MutationObserver(s=>{for(const r of s)if(r.type==="childList")for(const a of r.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&i(a)}).observe(document,{childList:!0,subtree:!0});function n(s){const r={};return s.integrity&&(r.integrity=s.integrity),s.referrerPolicy&&(r.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?r.credentials="include":s.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function i(s){if(s.ep)return;s.ep=!0;const r=n(s);fetch(s.href,r)}})();const el=!1;var Qn=Array.isArray,tl=Array.prototype.indexOf,Vt=Array.prototype.includes,Jn=Array.from,nl=Object.defineProperty,Bt=Object.getOwnPropertyDescriptor,il=Object.getOwnPropertyDescriptors,io=Object.prototype,sl=Array.prototype,is=Object.getPrototypeOf,or=Object.isExtensible;const so=()=>{};function rl(t){for(var e=0;e<t.length;e++)t[e]()}function ro(){var t,e,n=new Promise((i,s)=>{t=i,e=s});return{promise:n,resolve:t,reject:e}}function ol(t,e){if(Array.isArray(t))return t;if(!(Symbol.iterator in t))return Array.from(t);const n=[];for(const i of t)if(n.push(i),n.length===e)break;return n}const ce=2,Ht=4,$n=8,ss=1<<24,Ue=16,De=32,lt=64,ji=128,Ie=512,ne=1024,re=2048,Ge=4096,de=8192,Ee=16384,Mt=32768,Yi=1<<25,kt=65536,Xi=1<<17,al=1<<18,Qt=1<<19,ll=1<<20,Fe=1<<25,Tt=65536,Vn=1<<21,bn=1<<22,ot=1<<23,bt=Symbol("$state"),cl=Symbol("legacy props"),fl=Symbol(""),Xe=new class extends Error{name="StaleReactionError";message="The reaction that called `getAbortSignal()` was re-run or destroyed"},oo=!!globalThis.document?.contentType&&globalThis.document.contentType.includes("xml");function hl(t){throw new Error("https://svelte.dev/e/lifecycle_outside_component")}function ul(){throw new Error("https://svelte.dev/e/async_derived_orphan")}function dl(t,e,n){throw new Error("https://svelte.dev/e/each_key_duplicate")}function pl(t){throw new Error("https://svelte.dev/e/effect_in_teardown")}function vl(){throw new Error("https://svelte.dev/e/effect_in_unowned_derived")}function ml(t){throw new Error("https://svelte.dev/e/effect_orphan")}function gl(){throw new Error("https://svelte.dev/e/effect_update_depth_exceeded")}function yl(t){throw new Error("https://svelte.dev/e/props_invalid_value")}function wl(){throw new Error("https://svelte.dev/e/state_descriptors_fixed")}function bl(){throw new Error("https://svelte.dev/e/state_prototype_fixed")}function xl(){throw new Error("https://svelte.dev/e/state_unsafe_mutation")}function _l(){throw new Error("https://svelte.dev/e/svelte_boundary_reset_onerror")}const Sl=1,El=2,ao=4,kl=8,Tl=16,Al=1,Ml=4,Il=8,zl=16,Rl=1,Pl=2,ee=Symbol(),lo="http://www.w3.org/1999/xhtml",Cl="@attach";function Ll(){console.warn("https://svelte.dev/e/derived_inert")}function Dl(){console.warn("https://svelte.dev/e/select_multiple_invalid_value")}function Ol(){console.warn("https://svelte.dev/e/svelte_boundary_reset_noop")}function co(t){return t===this.v}function Nl(t,e){return t!=t?e==e:t!==e||t!==null&&typeof t=="object"||typeof t=="function"}function fo(t){return!Nl(t,this.v)}let Fl=!1;const ql=[];function xn(t,e=!1,n=!1){return qn(t,new Map,"",ql,null,n)}function qn(t,e,n,i,s=null,r=!1){if(typeof t=="object"&&t!==null){var a=e.get(t);if(a!==void 0)return a;if(t instanceof Map)return new Map(t);if(t instanceof Set)return new Set(t);if(Qn(t)){var o=Array(t.length);e.set(t,o),s!==null&&e.set(s,o);for(var l=0;l<t.length;l+=1){var c=t[l];l in t&&(o[l]=qn(c,e,n,i,null,r))}return o}if(is(t)===io){o={},e.set(t,o),s!==null&&e.set(s,o);for(var h of Object.keys(t))o[h]=qn(t[h],e,n,i,null,r);return o}if(t instanceof Date)return structuredClone(t);if(typeof t.toJSON=="function"&&!r)return qn(t.toJSON(),e,n,i,t)}if(t instanceof EventTarget)return t;try{return structuredClone(t)}catch{return t}}let we=null;function Wt(t){we=t}function It(t,e=!1,n){we={p:we,i:!1,c:null,e:null,s:t,x:null,r:q,l:null}}function zt(t){var e=we,n=e.e;if(n!==null){e.e=null;for(var i of n)Po(i)}return t!==void 0&&(e.x=t),e.i=!0,we=e.p,t??{}}function ho(){return!0}let gt=[];function uo(){var t=gt;gt=[],rl(t)}function Ze(t){if(gt.length===0&&!dn){var e=gt;queueMicrotask(()=>{e===gt&&uo()})}gt.push(t)}function Bl(){for(;gt.length>0;)uo()}function po(t){var e=q;if(e===null)return B.f|=ot,t;if((e.f&Mt)===0&&(e.f&Ht)===0)throw t;rt(t,e)}function rt(t,e){for(;e!==null;){if((e.f&ji)!==0){if((e.f&Mt)===0)throw t;try{e.b.error(t);return}catch(n){t=n}}e=e.parent}throw t}const Ul=-7169;function Q(t,e){t.f=t.f&Ul|e}function rs(t){(t.f&Ie)!==0||t.deps===null?Q(t,ne):Q(t,Ge)}function vo(t){if(t!==null)for(const e of t)(e.f&ce)===0||(e.f&Tt)===0||(e.f^=Tt,vo(e.deps))}function mo(t,e,n){(t.f&re)!==0?e.add(t):(t.f&Ge)!==0&&n.add(t),vo(t.deps),Q(t,ne)}let Pn=!1;function Gl(t){var e=Pn;try{return Pn=!1,[t(),Pn]}finally{Pn=e}}const ut=new Set;let F=null,Ce=null,Ki=null,dn=!1,Ti=!1,Ft=null,Bn=null;var ar=0;let Vl=1;class ct{id=Vl++;current=new Map;previous=new Map;#e=new Set;#t=new Set;#n=new Set;#o=new Map;#s=new Map;#a=null;#r=[];#i=[];#h=new Set;#l=new Set;#f=new Map;#p=new Set;is_fork=!1;#w=!1;#v=new Set;#u(){return this.is_fork||this.#s.size>0}#S(){for(const i of this.#v)for(const s of i.#s.keys()){for(var e=!1,n=s;n.parent!==null;){if(this.#f.has(n)){e=!0;break}n=n.parent}if(!e)return!0}return!1}skip_effect(e){this.#f.has(e)||this.#f.set(e,{d:[],m:[]}),this.#p.delete(e)}unskip_effect(e,n=i=>this.schedule(i)){var i=this.#f.get(e);if(i){this.#f.delete(e);for(var s of i.d)Q(s,re),n(s);for(s of i.m)Q(s,Ge),n(s)}this.#p.add(e)}#d(){if(ar++>1e3&&(ut.delete(this),Wl()),!this.#u()){for(const o of this.#h)this.#l.delete(o),Q(o,re),this.schedule(o);for(const o of this.#l)Q(o,Ge),this.schedule(o)}const e=this.#r;this.#r=[],this.apply();var n=Ft=[],i=[],s=Bn=[];for(const o of e)try{this.#T(o,n,i)}catch(l){throw wo(o),l}if(F=null,s.length>0){var r=ct.ensure();for(const o of s)r.schedule(o)}if(Ft=null,Bn=null,this.#u()||this.#S()){this.#E(i),this.#E(n);for(const[o,l]of this.#f)yo(o,l)}else{this.#o.size===0&&ut.delete(this),this.#h.clear(),this.#l.clear();for(const o of this.#e)o(this);this.#e.clear(),lr(i),lr(n),this.#a?.resolve()}var a=F;if(this.#r.length>0){const o=a??=this;o.#r.push(...this.#r.filter(l=>!o.#r.includes(l)))}a!==null&&(ut.add(a),a.#d())}#T(e,n,i){e.f^=ne;for(var s=e.first;s!==null;){var r=s.f,a=(r&(De|lt))!==0,o=a&&(r&ne)!==0,l=o||(r&de)!==0||this.#f.has(s);if(!l&&s.fn!==null){a?s.f^=ne:(r&Ht)!==0?n.push(s):In(s)&&((r&Ue)!==0&&this.#l.add(s),Yt(s));var c=s.first;if(c!==null){s=c;continue}}for(;s!==null;){var h=s.next;if(h!==null){s=h;break}s=s.parent}}}#E(e){for(var n=0;n<e.length;n+=1)mo(e[n],this.#h,this.#l)}capture(e,n,i=!1){e.v!==ee&&!this.previous.has(e)&&this.previous.set(e,e.v),(e.f&ot)===0&&(this.current.set(e,[n,i]),Ce?.set(e,n)),this.is_fork||(e.v=n)}activate(){F=this}deactivate(){F=null,Ce=null}flush(){try{Ti=!0,F=this,this.#d()}finally{ar=0,Ki=null,Ft=null,Bn=null,Ti=!1,F=null,Ce=null,xt.clear()}}discard(){for(const e of this.#t)e(this);this.#t.clear(),this.#n.clear(),ut.delete(this)}register_created_effect(e){this.#i.push(e)}#b(){for(const h of ut){var e=h.id<this.id,n=[];for(const[u,[d,p]]of this.current){if(h.current.has(u)){var i=h.current.get(u)[0];if(e&&d!==i)h.current.set(u,[d,p]);else continue}n.push(u)}var s=[...h.current.keys()].filter(u=>!this.current.has(u));if(s.length===0)e&&h.discard();else if(n.length>0){if(e)for(const u of this.#p)h.unskip_effect(u,d=>{(d.f&(Ue|bn))!==0?h.schedule(d):h.#E([d])});h.activate();var r=new Set,a=new Map;for(var o of n)go(o,s,r,a);a=new Map;var l=[...h.current.keys()].filter(u=>this.current.has(u)?this.current.get(u)[0]!==u:!0);for(const u of this.#i)(u.f&(Ee|de|Xi))===0&&os(u,l,a)&&((u.f&(bn|Ue))!==0?(Q(u,re),h.schedule(u)):h.#h.add(u));if(h.#r.length>0){h.apply();for(var c of h.#r)h.#T(c,[],[]);h.#r=[]}h.deactivate()}}for(const h of ut)h.#v.has(this)&&(h.#v.delete(this),h.#v.size===0&&!h.#u()&&(h.activate(),h.#d()))}increment(e,n){let i=this.#o.get(n)??0;if(this.#o.set(n,i+1),e){let s=this.#s.get(n)??0;this.#s.set(n,s+1)}}decrement(e,n,i){let s=this.#o.get(n)??0;if(s===1?this.#o.delete(n):this.#o.set(n,s-1),e){let r=this.#s.get(n)??0;r===1?this.#s.delete(n):this.#s.set(n,r-1)}this.#w||i||(this.#w=!0,Ze(()=>{this.#w=!1,this.flush()}))}transfer_effects(e,n){for(const i of e)this.#h.add(i);for(const i of n)this.#l.add(i);e.clear(),n.clear()}oncommit(e){this.#e.add(e)}ondiscard(e){this.#t.add(e)}on_fork_commit(e){this.#n.add(e)}run_fork_commit_callbacks(){for(const e of this.#n)e(this);this.#n.clear()}settled(){return(this.#a??=ro()).promise}static ensure(){if(F===null){const e=F=new ct;Ti||(ut.add(F),dn||Ze(()=>{F===e&&e.flush()}))}return F}apply(){{Ce=null;return}}schedule(e){if(Ki=e,e.b?.is_pending&&(e.f&(Ht|$n|ss))!==0&&(e.f&Mt)===0){e.b.defer_effect(e);return}for(var n=e;n.parent!==null;){n=n.parent;var i=n.f;if(Ft!==null&&n===q&&(B===null||(B.f&ce)===0))return;if((i&(lt|De))!==0){if((i&ne)===0)return;n.f^=ne}}this.#r.push(n)}}function Hl(t){var e=dn;dn=!0;try{for(var n;;){if(Bl(),F===null)return n;F.flush()}}finally{dn=e}}function Wl(){try{gl()}catch(t){rt(t,Ki)}}let Ye=null;function lr(t){var e=t.length;if(e!==0){for(var n=0;n<e;){var i=t[n++];if((i.f&(Ee|de))===0&&In(i)&&(Ye=new Set,Yt(i),i.deps===null&&i.first===null&&i.nodes===null&&i.teardown===null&&i.ac===null&&Do(i),Ye?.size>0)){xt.clear();for(const s of Ye){if((s.f&(Ee|de))!==0)continue;const r=[s];let a=s.parent;for(;a!==null;)Ye.has(a)&&(Ye.delete(a),r.push(a)),a=a.parent;for(let o=r.length-1;o>=0;o--){const l=r[o];(l.f&(Ee|de))===0&&Yt(l)}}Ye.clear()}}Ye=null}}function go(t,e,n,i){if(!n.has(t)&&(n.add(t),t.reactions!==null))for(const s of t.reactions){const r=s.f;(r&ce)!==0?go(s,e,n,i):(r&(bn|Ue))!==0&&(r&re)===0&&os(s,e,i)&&(Q(s,re),as(s))}}function os(t,e,n){const i=n.get(t);if(i!==void 0)return i;if(t.deps!==null)for(const s of t.deps){if(Vt.call(e,s))return!0;if((s.f&ce)!==0&&os(s,e,n))return n.set(s,!0),!0}return n.set(t,!1),!1}function as(t){F.schedule(t)}function yo(t,e){if(!((t.f&De)!==0&&(t.f&ne)!==0)){(t.f&re)!==0?e.d.push(t):(t.f&Ge)!==0&&e.m.push(t),Q(t,ne);for(var n=t.first;n!==null;)yo(n,e),n=n.next}}function wo(t){Q(t,ne);for(var e=t.first;e!==null;)wo(e),e=e.next}function bo(t){let e=0,n=ft(0),i;return()=>{fs()&&(f(n),Mn(()=>(e===0&&(i=Rt(()=>t(()=>pn(n)))),e+=1,()=>{Ze(()=>{e-=1,e===0&&(i?.(),i=void 0,pn(n))})})))}}var jl=kt|Qt;function Yl(t,e,n,i){new Xl(t,e,n,i)}class Xl{parent;is_pending=!1;transform_error;#e;#t=null;#n;#o;#s;#a=null;#r=null;#i=null;#h=null;#l=0;#f=0;#p=!1;#w=new Set;#v=new Set;#u=null;#S=bo(()=>(this.#u=ft(this.#l),()=>{this.#u=null}));constructor(e,n,i,s){this.#e=e,this.#n=n,this.#o=r=>{var a=q;a.b=this,a.f|=ji,i(r)},this.parent=q.b,this.transform_error=s??this.parent?.transform_error??(r=>r),this.#s=si(()=>{this.#b()},jl)}#d(){try{this.#a=ge(()=>this.#o(this.#e))}catch(e){this.error(e)}}#T(e){const n=this.#n.failed;n&&(this.#i=ge(()=>{n(this.#e,()=>e,()=>()=>{})}))}#E(){const e=this.#n.pending;e&&(this.is_pending=!0,this.#r=ge(()=>e(this.#e)),Ze(()=>{var n=this.#h=document.createDocumentFragment(),i=at();n.append(i),this.#a=this.#_(()=>ge(()=>this.#o(i))),this.#f===0&&(this.#e.before(n),this.#h=null,_t(this.#r,()=>{this.#r=null}),this.#I(F))}))}#b(){try{if(this.is_pending=this.has_pending_snippet(),this.#f=0,this.#l=0,this.#a=ge(()=>{this.#o(this.#e)}),this.#f>0){var e=this.#h=document.createDocumentFragment();ds(this.#a,e);const n=this.#n.pending;this.#r=ge(()=>n(this.#e))}else this.#I(F)}catch(n){this.error(n)}}#I(e){this.is_pending=!1,e.transfer_effects(this.#w,this.#v)}defer_effect(e){mo(e,this.#w,this.#v)}is_rendered(){return!this.is_pending&&(!this.parent||this.parent.is_rendered())}has_pending_snippet(){return!!this.#n.pending}#_(e){var n=q,i=B,s=we;Ve(this.#s),Re(this.#s),Wt(this.#s.ctx);try{return ct.ensure(),e()}catch(r){return po(r),null}finally{Ve(n),Re(i),Wt(s)}}#C(e,n){if(!this.has_pending_snippet()){this.parent&&this.parent.#C(e,n);return}this.#f+=e,this.#f===0&&(this.#I(n),this.#r&&_t(this.#r,()=>{this.#r=null}),this.#h&&(this.#e.before(this.#h),this.#h=null))}update_pending_count(e,n){this.#C(e,n),this.#l+=e,!(!this.#u||this.#p)&&(this.#p=!0,Ze(()=>{this.#p=!1,this.#u&&jt(this.#u,this.#l)}))}get_effect_pending(){return this.#S(),f(this.#u)}error(e){if(!this.#n.onerror&&!this.#n.failed)throw e;F?.is_fork?(this.#a&&F.skip_effect(this.#a),this.#r&&F.skip_effect(this.#r),this.#i&&F.skip_effect(this.#i),F.on_fork_commit(()=>{this.#G(e)})):this.#G(e)}#G(e){this.#a&&(oe(this.#a),this.#a=null),this.#r&&(oe(this.#r),this.#r=null),this.#i&&(oe(this.#i),this.#i=null);var n=this.#n.onerror;let i=this.#n.failed;var s=!1,r=!1;const a=()=>{if(s){Ol();return}s=!0,r&&_l(),this.#i!==null&&_t(this.#i,()=>{this.#i=null}),this.#_(()=>{this.#b()})},o=l=>{try{r=!0,n?.(l,a),r=!1}catch(c){rt(c,this.#s&&this.#s.parent)}i&&(this.#i=this.#_(()=>{try{return ge(()=>{var c=q;c.b=this,c.f|=ji,i(this.#e,()=>l,()=>a)})}catch(c){return rt(c,this.#s.parent),null}}))};Ze(()=>{var l;try{l=this.transform_error(e)}catch(c){rt(c,this.#s&&this.#s.parent);return}l!==null&&typeof l=="object"&&typeof l.then=="function"?l.then(o,c=>rt(c,this.#s&&this.#s.parent)):o(l)})}}function xo(t,e,n,i){const s=ei;var r=t.filter(d=>!d.settled);if(n.length===0&&r.length===0){i(e.map(s));return}var a=q,o=Kl(),l=r.length===1?r[0].promise:r.length>1?Promise.all(r.map(d=>d.promise)):null;function c(d){o();try{i(d)}catch(p){(a.f&Ee)===0&&rt(p,a)}Hn()}if(n.length===0){l.then(()=>c(e.map(s)));return}var h=_o();function u(){Promise.all(n.map(d=>Zl(d))).then(d=>c([...e.map(s),...d])).catch(d=>rt(d,a)).finally(()=>h())}l?l.then(()=>{o(),u(),Hn()}):u()}function Kl(){var t=q,e=B,n=we,i=F;return function(r=!0){Ve(t),Re(e),Wt(n),r&&(t.f&Ee)===0&&(i?.activate(),i?.apply())}}function Hn(t=!0){Ve(null),Re(null),Wt(null),t&&F?.deactivate()}function _o(){var t=q,e=t.b,n=F,i=e.is_rendered();return e.update_pending_count(1,n),n.increment(i,t),(s=!1)=>{e.update_pending_count(-1,n),n.decrement(i,t,s)}}function ei(t){var e=ce|re;return q!==null&&(q.f|=Qt),{ctx:we,deps:null,effects:null,equals:co,f:e,fn:t,reactions:null,rv:0,v:ee,wv:0,parent:q,ac:null}}function Zl(t,e,n){let i=q;i===null&&ul();var s=void 0,r=ft(ee),a=!B,o=new Map;return fc(()=>{var l=q,c=ro();s=c.promise;try{Promise.resolve(t()).then(c.resolve,c.reject).finally(Hn)}catch(p){c.reject(p),Hn()}var h=F;if(a){if((l.f&Mt)!==0)var u=_o();if(i.b.is_rendered())o.get(h)?.reject(Xe),o.delete(h);else{for(const p of o.values())p.reject(Xe);o.clear()}o.set(h,c)}const d=(p,g=void 0)=>{if(u){var y=g===Xe;u(y)}if(!(g===Xe||(l.f&Ee)!==0)){if(h.activate(),g)r.f|=ot,jt(r,g);else{(r.f&ot)!==0&&(r.f^=ot),jt(r,p);for(const[v,m]of o){if(o.delete(v),v===h)break;m.reject(Xe)}}h.deactivate()}};c.promise.then(d,p=>d(null,p||"unknown"))}),ni(()=>{for(const l of o.values())l.reject(Xe)}),new Promise(l=>{function c(h){function u(){h===s?l(r):c(s)}h.then(u,u)}c(s)})}function G(t){const e=ei(t);return Fo(e),e}function So(t){const e=ei(t);return e.equals=fo,e}function Ql(t){var e=t.effects;if(e!==null){t.effects=null;for(var n=0;n<e.length;n+=1)oe(e[n])}}function ls(t){var e,n=q,i=t.parent;if(!$e&&i!==null&&(i.f&(Ee|de))!==0)return Ll(),t.v;Ve(i);try{t.f&=~Tt,Ql(t),e=Go(t)}finally{Ve(n)}return e}function Eo(t){var e=ls(t);if(!t.equals(e)&&(t.wv=Bo(),(!F?.is_fork||t.deps===null)&&(F!==null?F.capture(t,e,!0):t.v=e,t.deps===null))){Q(t,ne);return}$e||(Ce!==null?(fs()||F?.is_fork)&&Ce.set(t,e):rs(t))}function Jl(t){if(t.effects!==null)for(const e of t.effects)(e.teardown||e.ac)&&(e.teardown?.(),e.ac?.abort(Xe),e.teardown=so,e.ac=null,_n(e,0),hs(e))}function ko(t){if(t.effects!==null)for(const e of t.effects)e.teardown&&Yt(e)}let Zi=new Set;const xt=new Map;let To=!1;function ft(t,e){var n={f:0,v:t,reactions:null,equals:co,rv:0,wv:0};return n}function O(t,e){const n=ft(t);return Fo(n),n}function $l(t,e=!1,n=!0){const i=ft(t);return e||(i.equals=fo),i}function A(t,e,n=!1){B!==null&&(!Le||(B.f&Xi)!==0)&&ho()&&(B.f&(ce|Ue|bn|Xi))!==0&&(ze===null||!Vt.call(ze,t))&&xl();let i=n?te(e):e;return jt(t,i,Bn)}function jt(t,e,n=null){if(!t.equals(e)){xt.set(t,$e?e:t.v);var i=ct.ensure();if(i.capture(t,e),(t.f&ce)!==0){const s=t;(t.f&re)!==0&&ls(s),Ce===null&&rs(s)}t.wv=Bo(),Ao(t,re,n),q!==null&&(q.f&ne)!==0&&(q.f&(De|lt))===0&&(Ae===null?dc([t]):Ae.push(t)),!i.is_fork&&Zi.size>0&&!To&&ec()}return e}function ec(){To=!1;for(const t of Zi)(t.f&ne)!==0&&Q(t,Ge),In(t)&&Yt(t);Zi.clear()}function pn(t){A(t,t.v+1)}function Ao(t,e,n){var i=t.reactions;if(i!==null)for(var s=i.length,r=0;r<s;r++){var a=i[r],o=a.f,l=(o&re)===0;if(l&&Q(a,e),(o&ce)!==0){var c=a;Ce?.delete(c),(o&Tt)===0&&(o&Ie&&(q===null||(q.f&Vn)===0)&&(a.f|=Tt),Ao(c,Ge,n))}else if(l){var h=a;(o&Ue)!==0&&Ye!==null&&Ye.add(h),n!==null?n.push(h):as(h)}}}function te(t){if(typeof t!="object"||t===null||bt in t)return t;const e=is(t);if(e!==io&&e!==sl)return t;var n=new Map,i=Qn(t),s=O(0),r=St,a=o=>{if(St===r)return o();var l=B,c=St;Re(null),ur(r);var h=o();return Re(l),ur(c),h};return i&&n.set("length",O(t.length)),new Proxy(t,{defineProperty(o,l,c){(!("value"in c)||c.configurable===!1||c.enumerable===!1||c.writable===!1)&&wl();var h=n.get(l);return h===void 0?a(()=>{var u=O(c.value);return n.set(l,u),u}):A(h,c.value,!0),!0},deleteProperty(o,l){var c=n.get(l);if(c===void 0){if(l in o){const h=a(()=>O(ee));n.set(l,h),pn(s)}}else A(c,ee),pn(s);return!0},get(o,l,c){if(l===bt)return t;var h=n.get(l),u=l in o;if(h===void 0&&(!u||Bt(o,l)?.writable)&&(h=a(()=>{var p=te(u?o[l]:ee),g=O(p);return g}),n.set(l,h)),h!==void 0){var d=f(h);return d===ee?void 0:d}return Reflect.get(o,l,c)},getOwnPropertyDescriptor(o,l){var c=Reflect.getOwnPropertyDescriptor(o,l);if(c&&"value"in c){var h=n.get(l);h&&(c.value=f(h))}else if(c===void 0){var u=n.get(l),d=u?.v;if(u!==void 0&&d!==ee)return{enumerable:!0,configurable:!0,value:d,writable:!0}}return c},has(o,l){if(l===bt)return!0;var c=n.get(l),h=c!==void 0&&c.v!==ee||Reflect.has(o,l);if(c!==void 0||q!==null&&(!h||Bt(o,l)?.writable)){c===void 0&&(c=a(()=>{var d=h?te(o[l]):ee,p=O(d);return p}),n.set(l,c));var u=f(c);if(u===ee)return!1}return h},set(o,l,c,h){var u=n.get(l),d=l in o;if(i&&l==="length")for(var p=c;p<u.v;p+=1){var g=n.get(p+"");g!==void 0?A(g,ee):p in o&&(g=a(()=>O(ee)),n.set(p+"",g))}if(u===void 0)(!d||Bt(o,l)?.writable)&&(u=a(()=>O(void 0)),A(u,te(c)),n.set(l,u));else{d=u.v!==ee;var y=a(()=>te(c));A(u,y)}var v=Reflect.getOwnPropertyDescriptor(o,l);if(v?.set&&v.set.call(h,c),!d){if(i&&typeof l=="string"){var m=n.get("length"),_=Number(l);Number.isInteger(_)&&_>=m.v&&A(m,_+1)}pn(s)}return!0},ownKeys(o){f(s);var l=Reflect.ownKeys(o).filter(u=>{var d=n.get(u);return d===void 0||d.v!==ee});for(var[c,h]of n)h.v!==ee&&!(c in o)&&l.push(c);return l},setPrototypeOf(){bl()}})}function cr(t){try{if(t!==null&&typeof t=="object"&&bt in t)return t[bt]}catch{}return t}function tc(t,e){return Object.is(cr(t),cr(e))}var Wn,Mo,Io,zo;function nc(){if(Wn===void 0){Wn=window,Mo=/Firefox/.test(navigator.userAgent);var t=Element.prototype,e=Node.prototype,n=Text.prototype;Io=Bt(e,"firstChild").get,zo=Bt(e,"nextSibling").get,or(t)&&(t.__click=void 0,t.__className=void 0,t.__attributes=null,t.__style=void 0,t.__e=void 0),or(n)&&(n.__t=void 0)}}function at(t=""){return document.createTextNode(t)}function jn(t){return Io.call(t)}function An(t){return zo.call(t)}function P(t,e){return jn(t)}function Ai(t,e=!1){{var n=jn(t);return n instanceof Comment&&n.data===""?An(n):n}}function N(t,e=1,n=!1){let i=t;for(;e--;)i=An(i);return i}function ic(t){t.textContent=""}function Ro(){return!1}function sc(t,e,n){return document.createElementNS(lo,t,void 0)}function rc(t,e){if(e){const n=document.body;t.autofocus=!0,Ze(()=>{document.activeElement===n&&t.focus()})}}let fr=!1;function oc(){fr||(fr=!0,document.addEventListener("reset",t=>{Promise.resolve().then(()=>{if(!t.defaultPrevented)for(const e of t.target.elements)e.__on_r?.()})},{capture:!0}))}function ti(t){var e=B,n=q;Re(null),Ve(null);try{return t()}finally{Re(e),Ve(n)}}function cs(t,e,n,i=n){t.addEventListener(e,()=>ti(n));const s=t.__on_r;s?t.__on_r=()=>{s(),i(!0)}:t.__on_r=()=>i(!0),oc()}function ac(t){q===null&&(B===null&&ml(),vl()),$e&&pl()}function lc(t,e){var n=e.last;n===null?e.last=e.first=t:(n.next=t,t.prev=n,e.last=t)}function He(t,e){var n=q;n!==null&&(n.f&de)!==0&&(t|=de);var i={ctx:we,deps:null,nodes:null,f:t|re|Ie,first:null,fn:e,last:null,next:null,parent:n,b:n&&n.b,prev:null,teardown:null,wv:0,ac:null};F?.register_created_effect(i);var s=i;if((t&Ht)!==0)Ft!==null?Ft.push(i):ct.ensure().schedule(i);else if(e!==null){try{Yt(i)}catch(a){throw oe(i),a}s.deps===null&&s.teardown===null&&s.nodes===null&&s.first===s.last&&(s.f&Qt)===0&&(s=s.first,(t&Ue)!==0&&(t&kt)!==0&&s!==null&&(s.f|=kt))}if(s!==null&&(s.parent=n,n!==null&&lc(s,n),B!==null&&(B.f&ce)!==0&&(t&lt)===0)){var r=B;(r.effects??=[]).push(s)}return i}function fs(){return B!==null&&!Le}function ni(t){const e=He($n,null);return Q(e,ne),e.teardown=t,e}function X(t){ac();var e=q.f,n=!B&&(e&De)!==0&&(e&Mt)===0;if(n){var i=we;(i.e??=[]).push(t)}else return Po(t)}function Po(t){return He(Ht|ll,t)}function cc(t){ct.ensure();const e=He(lt|Qt,t);return(n={})=>new Promise(i=>{n.outro?_t(e,()=>{oe(e),i(void 0)}):(oe(e),i(void 0))})}function ii(t){return He(Ht,t)}function fc(t){return He(bn|Qt,t)}function Mn(t,e=0){return He($n|e,t)}function le(t,e=[],n=[],i=[]){xo(i,e,n,s=>{He($n,()=>t(...s.map(f)))})}function si(t,e=0){var n=He(Ue|e,t);return n}function Co(t,e=0){var n=He(ss|e,t);return n}function ge(t){return He(De|Qt,t)}function Lo(t){var e=t.teardown;if(e!==null){const n=$e,i=B;hr(!0),Re(null);try{e.call(null)}finally{hr(n),Re(i)}}}function hs(t,e=!1){var n=t.first;for(t.first=t.last=null;n!==null;){const s=n.ac;s!==null&&ti(()=>{s.abort(Xe)});var i=n.next;(n.f&lt)!==0?n.parent=null:oe(n,e),n=i}}function hc(t){for(var e=t.first;e!==null;){var n=e.next;(e.f&De)===0&&oe(e),e=n}}function oe(t,e=!0){var n=!1;(e||(t.f&al)!==0)&&t.nodes!==null&&t.nodes.end!==null&&(uc(t.nodes.start,t.nodes.end),n=!0),Q(t,Yi),hs(t,e&&!n),_n(t,0);var i=t.nodes&&t.nodes.t;if(i!==null)for(const r of i)r.stop();Lo(t),t.f^=Yi,t.f|=Ee;var s=t.parent;s!==null&&s.first!==null&&Do(t),t.next=t.prev=t.teardown=t.ctx=t.deps=t.fn=t.nodes=t.ac=t.b=null}function uc(t,e){for(;t!==null;){var n=t===e?null:An(t);t.remove(),t=n}}function Do(t){var e=t.parent,n=t.prev,i=t.next;n!==null&&(n.next=i),i!==null&&(i.prev=n),e!==null&&(e.first===t&&(e.first=i),e.last===t&&(e.last=n))}function _t(t,e,n=!0){var i=[];Oo(t,i,!0);var s=()=>{n&&oe(t),e&&e()},r=i.length;if(r>0){var a=()=>--r||s();for(var o of i)o.out(a)}else s()}function Oo(t,e,n){if((t.f&de)===0){t.f^=de;var i=t.nodes&&t.nodes.t;if(i!==null)for(const o of i)(o.is_global||n)&&e.push(o);for(var s=t.first;s!==null;){var r=s.next;if((s.f&lt)===0){var a=(s.f&kt)!==0||(s.f&De)!==0&&(t.f&Ue)!==0;Oo(s,e,a?n:!1)}s=r}}}function us(t){No(t,!0)}function No(t,e){if((t.f&de)!==0){t.f^=de,(t.f&ne)===0&&(Q(t,re),ct.ensure().schedule(t));for(var n=t.first;n!==null;){var i=n.next,s=(n.f&kt)!==0||(n.f&De)!==0;No(n,s?e:!1),n=i}var r=t.nodes&&t.nodes.t;if(r!==null)for(const a of r)(a.is_global||e)&&a.in()}}function ds(t,e){if(t.nodes)for(var n=t.nodes.start,i=t.nodes.end;n!==null;){var s=n===i?null:An(n);e.append(n),n=s}}let Un=!1,$e=!1;function hr(t){$e=t}let B=null,Le=!1;function Re(t){B=t}let q=null;function Ve(t){q=t}let ze=null;function Fo(t){B!==null&&(ze===null?ze=[t]:ze.push(t))}let me=null,_e=0,Ae=null;function dc(t){Ae=t}let qo=1,yt=0,St=yt;function ur(t){St=t}function Bo(){return++qo}function In(t){var e=t.f;if((e&re)!==0)return!0;if(e&ce&&(t.f&=~Tt),(e&Ge)!==0){for(var n=t.deps,i=n.length,s=0;s<i;s++){var r=n[s];if(In(r)&&Eo(r),r.wv>t.wv)return!0}(e&Ie)!==0&&Ce===null&&Q(t,ne)}return!1}function Uo(t,e,n=!0){var i=t.reactions;if(i!==null&&!(ze!==null&&Vt.call(ze,t)))for(var s=0;s<i.length;s++){var r=i[s];(r.f&ce)!==0?Uo(r,e,!1):e===r&&(n?Q(r,re):(r.f&ne)!==0&&Q(r,Ge),as(r))}}function Go(t){var e=me,n=_e,i=Ae,s=B,r=ze,a=we,o=Le,l=St,c=t.f;me=null,_e=0,Ae=null,B=(c&(De|lt))===0?t:null,ze=null,Wt(t.ctx),Le=!1,St=++yt,t.ac!==null&&(ti(()=>{t.ac.abort(Xe)}),t.ac=null);try{t.f|=Vn;var h=t.fn,u=h();t.f|=Mt;var d=t.deps,p=F?.is_fork;if(me!==null){var g;if(p||_n(t,_e),d!==null&&_e>0)for(d.length=_e+me.length,g=0;g<me.length;g++)d[_e+g]=me[g];else t.deps=d=me;if(fs()&&(t.f&Ie)!==0)for(g=_e;g<d.length;g++)(d[g].reactions??=[]).push(t)}else!p&&d!==null&&_e<d.length&&(_n(t,_e),d.length=_e);if(ho()&&Ae!==null&&!Le&&d!==null&&(t.f&(ce|Ge|re))===0)for(g=0;g<Ae.length;g++)Uo(Ae[g],t);if(s!==null&&s!==t){if(yt++,s.deps!==null)for(let y=0;y<n;y+=1)s.deps[y].rv=yt;if(e!==null)for(const y of e)y.rv=yt;Ae!==null&&(i===null?i=Ae:i.push(...Ae))}return(t.f&ot)!==0&&(t.f^=ot),u}catch(y){return po(y)}finally{t.f^=Vn,me=e,_e=n,Ae=i,B=s,ze=r,Wt(a),Le=o,St=l}}function pc(t,e){let n=e.reactions;if(n!==null){var i=tl.call(n,t);if(i!==-1){var s=n.length-1;s===0?n=e.reactions=null:(n[i]=n[s],n.pop())}}if(n===null&&(e.f&ce)!==0&&(me===null||!Vt.call(me,e))){var r=e;(r.f&Ie)!==0&&(r.f^=Ie,r.f&=~Tt),r.v!==ee&&rs(r),Jl(r),_n(r,0)}}function _n(t,e){var n=t.deps;if(n!==null)for(var i=e;i<n.length;i++)pc(t,n[i])}function Yt(t){var e=t.f;if((e&Ee)===0){Q(t,ne);var n=q,i=Un;q=t,Un=!0;try{(e&(Ue|ss))!==0?hc(t):hs(t),Lo(t);var s=Go(t);t.teardown=typeof s=="function"?s:null,t.wv=qo;var r;el&&Fl&&(t.f&re)!==0&&t.deps}finally{Un=i,q=n}}}async function vc(){await Promise.resolve(),Hl()}function f(t){var e=t.f,n=(e&ce)!==0;if(B!==null&&!Le){var i=q!==null&&(q.f&Ee)!==0;if(!i&&(ze===null||!Vt.call(ze,t))){var s=B.deps;if((B.f&Vn)!==0)t.rv<yt&&(t.rv=yt,me===null&&s!==null&&s[_e]===t?_e++:me===null?me=[t]:me.push(t));else{(B.deps??=[]).push(t);var r=t.reactions;r===null?t.reactions=[B]:Vt.call(r,B)||r.push(B)}}}if($e&&xt.has(t))return xt.get(t);if(n){var a=t;if($e){var o=a.v;return((a.f&ne)===0&&a.reactions!==null||Ho(a))&&(o=ls(a)),xt.set(a,o),o}var l=(a.f&Ie)===0&&!Le&&B!==null&&(Un||(B.f&Ie)!==0),c=(a.f&Mt)===0;In(a)&&(l&&(a.f|=Ie),Eo(a)),l&&!c&&(ko(a),Vo(a))}if(Ce?.has(t))return Ce.get(t);if((t.f&ot)!==0)throw t.v;return t.v}function Vo(t){if(t.f|=Ie,t.deps!==null)for(const e of t.deps)(e.reactions??=[]).push(t),(e.f&ce)!==0&&(e.f&Ie)===0&&(ko(e),Vo(e))}function Ho(t){if(t.v===ee)return!0;if(t.deps===null)return!1;for(const e of t.deps)if(xt.has(e)||(e.f&ce)!==0&&Ho(e))return!0;return!1}function Rt(t){var e=Le;try{return Le=!0,t()}finally{Le=e}}function mc(t){return t.endsWith("capture")&&t!=="gotpointercapture"&&t!=="lostpointercapture"}const gc=["beforeinput","click","change","dblclick","contextmenu","focusin","focusout","input","keydown","keyup","mousedown","mousemove","mouseout","mouseover","mouseup","pointerdown","pointermove","pointerout","pointerover","pointerup","touchend","touchmove","touchstart"];function yc(t){return gc.includes(t)}const wc={formnovalidate:"formNoValidate",ismap:"isMap",nomodule:"noModule",playsinline:"playsInline",readonly:"readOnly",defaultvalue:"defaultValue",defaultchecked:"defaultChecked",srcobject:"srcObject",novalidate:"noValidate",allowfullscreen:"allowFullscreen",disablepictureinpicture:"disablePictureInPicture",disableremoteplayback:"disableRemotePlayback"};function bc(t){return t=t.toLowerCase(),wc[t]??t}const xc=["touchstart","touchmove"];function _c(t){return xc.includes(t)}const fn=Symbol("events"),Wo=new Set,Qi=new Set;function ps(t,e,n,i={}){function s(r){if(i.capture||Ji.call(e,r),!r.cancelBubble)return ti(()=>n?.call(this,r))}return t.startsWith("pointer")||t.startsWith("touch")||t==="wheel"?Ze(()=>{e.addEventListener(t,s,i)}):e.addEventListener(t,s,i),s}function Sn(t,e,n,i={}){var s=ps(e,t,n,i);return()=>{t.removeEventListener(e,s,i)}}function jo(t,e,n,i,s){var r={capture:i,passive:s},a=ps(t,e,n,r);(e===document.body||e===window||e===document||e instanceof HTMLMediaElement)&&ni(()=>{e.removeEventListener(t,a,r)})}function he(t,e,n){(e[fn]??={})[t]=n}function ri(t){for(var e=0;e<t.length;e++)Wo.add(t[e]);for(var n of Qi)n(t)}let dr=null;function Ji(t){var e=this,n=e.ownerDocument,i=t.type,s=t.composedPath?.()||[],r=s[0]||t.target;dr=t;var a=0,o=dr===t&&t[fn];if(o){var l=s.indexOf(o);if(l!==-1&&(e===document||e===window)){t[fn]=e;return}var c=s.indexOf(e);if(c===-1)return;l<=c&&(a=l)}if(r=s[a]||t.target,r!==e){nl(t,"currentTarget",{configurable:!0,get(){return r||n}});var h=B,u=q;Re(null),Ve(null);try{for(var d,p=[];r!==null;){var g=r.assignedSlot||r.parentNode||r.host||null;try{var y=r[fn]?.[i];y!=null&&(!r.disabled||t.target===r)&&y.call(r,t)}catch(v){d?p.push(v):d=v}if(t.cancelBubble||g===e||g===null)break;r=g}if(d){for(let v of p)queueMicrotask(()=>{throw v});throw d}}finally{t[fn]=e,delete t.currentTarget,Re(h),Ve(u)}}}const Sc=globalThis?.window?.trustedTypes&&globalThis.window.trustedTypes.createPolicy("svelte-trusted-html",{createHTML:t=>t});function Ec(t){return Sc?.createHTML(t)??t}function kc(t){var e=sc("template");return e.innerHTML=Ec(t.replaceAll("<!>","<!---->")),e.content}function $i(t,e){var n=q;n.nodes===null&&(n.nodes={start:t,end:e,a:null,t:null})}function K(t,e){var n=(e&Rl)!==0,i=(e&Pl)!==0,s,r=!t.startsWith("<!>");return()=>{s===void 0&&(s=kc(r?t:"<!>"+t),n||(s=jn(s)));var a=i||Mo?document.importNode(s,!0):s.cloneNode(!0);if(n){var o=jn(a),l=a.lastChild;$i(o,l)}else $i(a,a);return a}}function Mi(t=""){{var e=at(t+"");return $i(e,e),e}}function W(t,e){t!==null&&t.before(e)}function se(t,e){var n=e==null?"":typeof e=="object"?`${e}`:e;n!==(t.__t??=t.nodeValue)&&(t.__t=n,t.nodeValue=`${n}`)}function Tc(t,e){return Ac(t,e)}const Cn=new Map;function Ac(t,{target:e,anchor:n,props:i={},events:s,context:r,intro:a=!0,transformError:o}){nc();var l=void 0,c=cc(()=>{var h=n??e.appendChild(at());Yl(h,{pending:()=>{}},p=>{It({});var g=we;r&&(g.c=r),s&&(i.$$events=s),l=t(p,i)||{},zt()},o);var u=new Set,d=p=>{for(var g=0;g<p.length;g++){var y=p[g];if(!u.has(y)){u.add(y);var v=_c(y);for(const b of[e,document]){var m=Cn.get(b);m===void 0&&(m=new Map,Cn.set(b,m));var _=m.get(y);_===void 0?(b.addEventListener(y,Ji,{passive:v}),m.set(y,1)):m.set(y,_+1)}}}};return d(Jn(Wo)),Qi.add(d),()=>{for(var p of u)for(const v of[e,document]){var g=Cn.get(v),y=g.get(p);--y==0?(v.removeEventListener(p,Ji),g.delete(p),g.size===0&&Cn.delete(v)):g.set(p,y)}Qi.delete(d),h!==n&&h.parentNode?.removeChild(h)}});return Mc.set(l,c),l}let Mc=new WeakMap;class Yo{anchor;#e=new Map;#t=new Map;#n=new Map;#o=new Set;#s=!0;constructor(e,n=!0){this.anchor=e,this.#s=n}#a=e=>{if(this.#e.has(e)){var n=this.#e.get(e),i=this.#t.get(n);if(i)us(i),this.#o.delete(n);else{var s=this.#n.get(n);s&&(this.#t.set(n,s.effect),this.#n.delete(n),s.fragment.lastChild.remove(),this.anchor.before(s.fragment),i=s.effect)}for(const[r,a]of this.#e){if(this.#e.delete(r),r===e)break;const o=this.#n.get(a);o&&(oe(o.effect),this.#n.delete(a))}for(const[r,a]of this.#t){if(r===n||this.#o.has(r))continue;const o=()=>{if(Array.from(this.#e.values()).includes(r)){var c=document.createDocumentFragment();ds(a,c),c.append(at()),this.#n.set(r,{effect:a,fragment:c})}else oe(a);this.#o.delete(r),this.#t.delete(r)};this.#s||!i?(this.#o.add(r),_t(a,o,!1)):o()}}};#r=e=>{this.#e.delete(e);const n=Array.from(this.#e.values());for(const[i,s]of this.#n)n.includes(i)||(oe(s.effect),this.#n.delete(i))};ensure(e,n){var i=F,s=Ro();if(n&&!this.#t.has(e)&&!this.#n.has(e))if(s){var r=document.createDocumentFragment(),a=at();r.append(a),this.#n.set(e,{effect:ge(()=>n(a)),fragment:r})}else this.#t.set(e,ge(()=>n(this.anchor)));if(this.#e.set(i,e),s){for(const[o,l]of this.#t)o===e?i.unskip_effect(l):i.skip_effect(l);for(const[o,l]of this.#n)o===e?i.unskip_effect(l.effect):i.skip_effect(l.effect);i.oncommit(this.#a),i.ondiscard(this.#r)}else this.#a(i)}}function st(t,e,n=!1){var i=new Yo(t),s=n?kt:0;function r(a,o){i.ensure(a,o)}si(()=>{var a=!1;e((o,l=0)=>{a=!0,r(l,o)}),a||r(-1,null)},s)}function hn(t,e){return e}function Ic(t,e,n){for(var i=[],s=e.length,r,a=e.length,o=0;o<s;o++){let u=e[o];_t(u,()=>{if(r){if(r.pending.delete(u),r.done.add(u),r.pending.size===0){var d=t.outrogroups;es(t,Jn(r.done)),d.delete(r),d.size===0&&(t.outrogroups=null)}}else a-=1},!1)}if(a===0){var l=i.length===0&&n!==null;if(l){var c=n,h=c.parentNode;ic(h),h.append(c),t.items.clear()}es(t,e,!l)}else r={pending:new Set(e),done:new Set},(t.outrogroups??=new Set).add(r)}function es(t,e,n=!0){var i;if(t.pending.size>0){i=new Set;for(const a of t.pending.values())for(const o of a)i.add(t.items.get(o).e)}for(var s=0;s<e.length;s++){var r=e[s];if(i?.has(r)){r.f|=Fe;const a=document.createDocumentFragment();ds(r,a)}else oe(e[s],n)}}var pr;function nt(t,e,n,i,s,r=null){var a=t,o=new Map,l=(e&ao)!==0;if(l){var c=t;a=c.appendChild(at())}var h=null,u=So(()=>{var b=n();return Qn(b)?b:b==null?[]:Jn(b)}),d,p=new Map,g=!0;function y(b){(_.effect.f&Ee)===0&&(_.pending.delete(b),_.fallback=h,zc(_,d,a,e,i),h!==null&&(d.length===0?(h.f&Fe)===0?us(h):(h.f^=Fe,un(h,null,a)):_t(h,()=>{h=null})))}function v(b){_.pending.delete(b)}var m=si(()=>{d=f(u);for(var b=d.length,S=new Set,E=F,I=Ro(),k=0;k<b;k+=1){var x=d[k],R=i(x,k),z=g?null:o.get(R);z?(z.v&&jt(z.v,x),z.i&&jt(z.i,k),I&&E.unskip_effect(z.e)):(z=Rc(o,g?a:pr??=at(),x,R,k,s,e,n),g||(z.e.f|=Fe),o.set(R,z)),S.add(R)}if(b===0&&r&&!h&&(g?h=ge(()=>r(a)):(h=ge(()=>r(pr??=at())),h.f|=Fe)),b>S.size&&dl(),!g)if(p.set(E,S),I){for(const[T,C]of o)S.has(T)||E.skip_effect(C.e);E.oncommit(y),E.ondiscard(v)}else y(E);f(u)}),_={effect:m,items:o,pending:p,outrogroups:null,fallback:h};g=!1}function nn(t){for(;t!==null&&(t.f&De)===0;)t=t.next;return t}function zc(t,e,n,i,s){var r=(i&kl)!==0,a=e.length,o=t.items,l=nn(t.effect.first),c,h=null,u,d=[],p=[],g,y,v,m;if(r)for(m=0;m<a;m+=1)g=e[m],y=s(g,m),v=o.get(y).e,(v.f&Fe)===0&&(v.nodes?.a?.measure(),(u??=new Set).add(v));for(m=0;m<a;m+=1){if(g=e[m],y=s(g,m),v=o.get(y).e,t.outrogroups!==null)for(const z of t.outrogroups)z.pending.delete(v),z.done.delete(v);if((v.f&de)!==0&&(us(v),r&&(v.nodes?.a?.unfix(),(u??=new Set).delete(v))),(v.f&Fe)!==0)if(v.f^=Fe,v===l)un(v,null,n);else{var _=h?h.next:l;v===t.effect.last&&(t.effect.last=v.prev),v.prev&&(v.prev.next=v.next),v.next&&(v.next.prev=v.prev),tt(t,h,v),tt(t,v,_),un(v,_,n),h=v,d=[],p=[],l=nn(h.next);continue}if(v!==l){if(c!==void 0&&c.has(v)){if(d.length<p.length){var b=p[0],S;h=b.prev;var E=d[0],I=d[d.length-1];for(S=0;S<d.length;S+=1)un(d[S],b,n);for(S=0;S<p.length;S+=1)c.delete(p[S]);tt(t,E.prev,I.next),tt(t,h,E),tt(t,I,b),l=b,h=I,m-=1,d=[],p=[]}else c.delete(v),un(v,l,n),tt(t,v.prev,v.next),tt(t,v,h===null?t.effect.first:h.next),tt(t,h,v),h=v;continue}for(d=[],p=[];l!==null&&l!==v;)(c??=new Set).add(l),p.push(l),l=nn(l.next);if(l===null)continue}(v.f&Fe)===0&&d.push(v),h=v,l=nn(v.next)}if(t.outrogroups!==null){for(const z of t.outrogroups)z.pending.size===0&&(es(t,Jn(z.done)),t.outrogroups?.delete(z));t.outrogroups.size===0&&(t.outrogroups=null)}if(l!==null||c!==void 0){var k=[];if(c!==void 0)for(v of c)(v.f&de)===0&&k.push(v);for(;l!==null;)(l.f&de)===0&&l!==t.fallback&&k.push(l),l=nn(l.next);var x=k.length;if(x>0){var R=(i&ao)!==0&&a===0?n:null;if(r){for(m=0;m<x;m+=1)k[m].nodes?.a?.measure();for(m=0;m<x;m+=1)k[m].nodes?.a?.fix()}Ic(t,k,R)}}r&&Ze(()=>{if(u!==void 0)for(v of u)v.nodes?.a?.apply()})}function Rc(t,e,n,i,s,r,a,o){var l=(a&Sl)!==0?(a&Tl)===0?$l(n,!1,!1):ft(n):null,c=(a&El)!==0?ft(s):null;return{v:l,i:c,e:ge(()=>(r(e,l??n,c??s,o),()=>{t.delete(i)}))}}function un(t,e,n){if(t.nodes)for(var i=t.nodes.start,s=t.nodes.end,r=e&&(e.f&Fe)===0?e.nodes.start:n;i!==null;){var a=An(i);if(r.before(i),i===s)return;i=a}}function tt(t,e,n){e===null?t.effect.first=n:e.next=n,n===null?t.effect.last=e:n.prev=e}function Pc(t,e,...n){var i=new Yo(t);si(()=>{const s=e()??null;i.ensure(s,s&&(r=>s(r,...n)))},kt)}function Cc(t,e){var n=void 0,i;Co(()=>{n!==(n=e())&&(i&&(oe(i),i=null),n&&(i=ge(()=>{ii(()=>n(t))})))})}function Xo(t){var e,n,i="";if(typeof t=="string"||typeof t=="number")i+=t;else if(typeof t=="object")if(Array.isArray(t)){var s=t.length;for(e=0;e<s;e++)t[e]&&(n=Xo(t[e]))&&(i&&(i+=" "),i+=n)}else for(n in t)t[n]&&(i&&(i+=" "),i+=n);return i}function Lc(){for(var t,e,n=0,i="",s=arguments.length;n<s;n++)(t=arguments[n])&&(e=Xo(t))&&(i&&(i+=" "),i+=e);return i}function Dc(t){return typeof t=="object"?Lc(t):t??""}const vr=[...` 	
\r\f \v\uFEFF`];function Oc(t,e,n){var i=t==null?"":""+t;if(e&&(i=i?i+" "+e:e),n){for(var s of Object.keys(n))if(n[s])i=i?i+" "+s:s;else if(i.length)for(var r=s.length,a=0;(a=i.indexOf(s,a))>=0;){var o=a+r;(a===0||vr.includes(i[a-1]))&&(o===i.length||vr.includes(i[o]))?i=(a===0?"":i.substring(0,a))+i.substring(o+1):a=o}}return i===""?null:i}function mr(t,e=!1){var n=e?" !important;":";",i="";for(var s of Object.keys(t)){var r=t[s];r!=null&&r!==""&&(i+=" "+s+": "+r+n)}return i}function Ii(t){return t[0]!=="-"||t[1]!=="-"?t.toLowerCase():t}function Nc(t,e){if(e){var n="",i,s;if(Array.isArray(e)?(i=e[0],s=e[1]):i=e,t){t=String(t).replaceAll(/\s*\/\*.*?\*\/\s*/g,"").trim();var r=!1,a=0,o=!1,l=[];i&&l.push(...Object.keys(i).map(Ii)),s&&l.push(...Object.keys(s).map(Ii));var c=0,h=-1;const y=t.length;for(var u=0;u<y;u++){var d=t[u];if(o?d==="/"&&t[u-1]==="*"&&(o=!1):r?r===d&&(r=!1):d==="/"&&t[u+1]==="*"?o=!0:d==='"'||d==="'"?r=d:d==="("?a++:d===")"&&a--,!o&&r===!1&&a===0){if(d===":"&&h===-1)h=u;else if(d===";"||u===y-1){if(h!==-1){var p=Ii(t.substring(c,h).trim());if(!l.includes(p)){d!==";"&&u++;var g=t.substring(c,u).trim();n+=" "+g+";"}}c=u+1,h=-1}}}}return i&&(n+=mr(i)),s&&(n+=mr(s,!0)),n=n.trim(),n===""?null:n}return t==null?null:String(t)}function ts(t,e,n,i,s,r){var a=t.__className;if(a!==n||a===void 0){var o=Oc(n,i,r);o==null?t.removeAttribute("class"):e?t.className=o:t.setAttribute("class",o),t.__className=n}else if(r&&s!==r)for(var l in r){var c=!!r[l];(s==null||c!==!!s[l])&&t.classList.toggle(l,c)}return r}function zi(t,e={},n,i){for(var s in n){var r=n[s];e[s]!==r&&(n[s]==null?t.style.removeProperty(s):t.style.setProperty(s,r,i))}}function Fc(t,e,n,i){var s=t.__style;if(s!==e){var r=Nc(e,i);r==null?t.removeAttribute("style"):t.style.cssText=r,t.__style=e}else i&&(Array.isArray(i)?(zi(t,n?.[0],i[0]),zi(t,n?.[1],i[1],"important")):zi(t,n,i));return i}function En(t,e,n=!1){if(t.multiple){if(e==null)return;if(!Qn(e))return Dl();for(var i of t.options)i.selected=e.includes(vn(i));return}for(i of t.options){var s=vn(i);if(tc(s,e)){i.selected=!0;return}}(!n||e!==void 0)&&(t.selectedIndex=-1)}function vs(t){var e=new MutationObserver(()=>{En(t,t.__value)});e.observe(t,{childList:!0,subtree:!0,attributes:!0,attributeFilter:["value"]}),ni(()=>{e.disconnect()})}function sn(t,e,n=e){var i=new WeakSet,s=!0;cs(t,"change",r=>{var a=r?"[selected]":":checked",o;if(t.multiple)o=[].map.call(t.querySelectorAll(a),vn);else{var l=t.querySelector(a)??t.querySelector("option:not([disabled])");o=l&&vn(l)}n(o),t.__value=o,F!==null&&i.add(F)}),ii(()=>{var r=e();if(t===document.activeElement){var a=F;if(i.has(a))return}if(En(t,r,s),s&&r===void 0){var o=t.querySelector(":checked");o!==null&&(r=vn(o),n(r))}t.__value=r,s=!1}),vs(t)}function vn(t){return"__value"in t?t.__value:t.value}const rn=Symbol("class"),on=Symbol("style"),Ko=Symbol("is custom element"),Zo=Symbol("is html"),qc=oo?"option":"OPTION",Bc=oo?"select":"SELECT";function Uc(t,e){e?t.hasAttribute("selected")||t.setAttribute("selected",""):t.removeAttribute("selected")}function ve(t,e,n,i){var s=Qo(t);s[e]!==(s[e]=n)&&(e==="loading"&&(t[fl]=n),n==null?t.removeAttribute(e):typeof n!="string"&&Jo(t).includes(e)?t[e]=n:t.setAttribute(e,n))}function Gc(t,e,n,i,s=!1,r=!1){var a=Qo(t),o=a[Ko],l=!a[Zo],c=e||{},h=t.nodeName===qc;for(var u in e)u in n||(n[u]=null);n.class?n.class=Dc(n.class):n[rn]&&(n.class=null),n[on]&&(n.style??=null);var d=Jo(t);for(const b in n){let S=n[b];if(h&&b==="value"&&S==null){t.value=t.__value="",c[b]=S;continue}if(b==="class"){var p=t.namespaceURI==="http://www.w3.org/1999/xhtml";ts(t,p,S,i,e?.[rn],n[rn]),c[b]=S,c[rn]=n[rn];continue}if(b==="style"){Fc(t,S,e?.[on],n[on]),c[b]=S,c[on]=n[on];continue}var g=c[b];if(!(S===g&&!(S===void 0&&t.hasAttribute(b)))){c[b]=S;var y=b[0]+b[1];if(y!=="$$")if(y==="on"){const E={},I="$$"+b;let k=b.slice(2);var v=yc(k);if(mc(k)&&(k=k.slice(0,-7),E.capture=!0),!v&&g){if(S!=null)continue;t.removeEventListener(k,c[I],E),c[I]=null}if(v)he(k,t,S),ri([k]);else if(S!=null){let x=function(R){c[b].call(this,R)};c[I]=ps(k,t,x,E)}}else if(b==="style")ve(t,b,S);else if(b==="autofocus")rc(t,!!S);else if(!o&&(b==="__value"||b==="value"&&S!=null))t.value=t.__value=S;else if(b==="selected"&&h)Uc(t,S);else{var m=b;l||(m=bc(m));var _=m==="defaultValue"||m==="defaultChecked";if(S==null&&!o&&!_)if(a[b]=null,m==="value"||m==="checked"){let E=t;const I=e===void 0;if(m==="value"){let k=E.defaultValue;E.removeAttribute(m),E.defaultValue=k,E.value=E.__value=I?k:null}else{let k=E.defaultChecked;E.removeAttribute(m),E.defaultChecked=k,E.checked=I?k:!1}}else t.removeAttribute(b);else _||d.includes(m)&&(o||typeof S!="string")?(t[m]=S,m in a&&(a[m]=ee)):typeof S!="function"&&ve(t,m,S)}}}return c}function Vc(t,e,n=[],i=[],s=[],r,a=!1,o=!1){xo(s,n,i,l=>{var c=void 0,h={},u=t.nodeName===Bc,d=!1;if(Co(()=>{var g=e(...l.map(f)),y=Gc(t,c,g,r,a,o);d&&u&&"value"in g&&En(t,g.value);for(let m of Object.getOwnPropertySymbols(h))g[m]||oe(h[m]);for(let m of Object.getOwnPropertySymbols(g)){var v=g[m];m.description===Cl&&(!c||v!==c[m])&&(h[m]&&oe(h[m]),h[m]=ge(()=>Cc(t,()=>v))),y[m]=v}c=y}),u){var p=t;ii(()=>{En(p,c.value,!0),vs(p)})}d=!0})}function Qo(t){return t.__attributes??={[Ko]:t.nodeName.includes("-"),[Zo]:t.namespaceURI===lo}}var gr=new Map;function Jo(t){var e=t.getAttribute("is")||t.nodeName,n=gr.get(e);if(n)return n;gr.set(e,n=[]);for(var i,s=t,r=Element.prototype;r!==s;){i=il(s);for(var a in i)i[a].set&&n.push(a);s=is(s)}return n}function Hc(t,e,n=e){var i=new WeakSet;cs(t,"input",async s=>{var r=s?t.defaultValue:t.value;if(r=Ri(t)?Pi(r):r,n(r),F!==null&&i.add(F),await vc(),r!==(r=e())){var a=t.selectionStart,o=t.selectionEnd,l=t.value.length;if(t.value=r??"",o!==null){var c=t.value.length;a===o&&o===l&&c>l?(t.selectionStart=c,t.selectionEnd=c):(t.selectionStart=a,t.selectionEnd=Math.min(o,c))}}}),Rt(e)==null&&t.value&&(n(Ri(t)?Pi(t.value):t.value),F!==null&&i.add(F)),Mn(()=>{var s=e();if(t===document.activeElement){var r=F;if(i.has(r))return}Ri(t)&&s===Pi(t.value)||t.type==="date"&&!s&&!t.value||s!==t.value&&(t.value=s??"")})}function Wc(t,e,n=e){cs(t,"change",i=>{var s=i?t.defaultChecked:t.checked;n(s)}),Rt(e)==null&&n(t.checked),Mn(()=>{var i=e();t.checked=!!i})}function Ri(t){var e=t.type;return e==="number"||e==="range"}function Pi(t){return t===""?null:+t}function yr(t,e){return t===e||t?.[bt]===e}function Ut(t={},e,n,i){var s=we.r,r=q;return ii(()=>{var a,o;return Mn(()=>{a=o,o=[],Rt(()=>{t!==n(...o)&&(e(t,...o),a&&yr(n(...a),t)&&e(null,...a))})}),()=>{let l=r;for(;l!==s&&l.parent!==null&&l.parent.f&Yi;)l=l.parent;const c=()=>{o&&yr(n(...o),t)&&e(null,...o)},h=l.teardown;l.teardown=()=>{c(),h?.()}}}),t}function jc(t,e,n,i,s){var r=()=>{i(n[t])};n.addEventListener(e,r),s?Mn(()=>{n[t]=s()}):r(),(n===document.body||n===window||n===document)&&ni(()=>{n.removeEventListener(e,r)})}const Yc={get(t,e){if(!t.exclude.includes(e))return t.props[e]},set(t,e){return!1},getOwnPropertyDescriptor(t,e){if(!t.exclude.includes(e)&&e in t.props)return{enumerable:!0,configurable:!0,value:t.props[e]}},has(t,e){return t.exclude.includes(e)?!1:e in t.props},ownKeys(t){return Reflect.ownKeys(t.props).filter(e=>!t.exclude.includes(e))}};function Xc(t,e,n){return new Proxy({props:t,exclude:e},Yc)}function oi(t,e,n,i){var s=(n&Il)!==0,r=(n&zl)!==0,a=i,o=!0,l=()=>(o&&(o=!1,a=r?Rt(i):i),a);let c;if(s){var h=bt in t||cl in t;c=Bt(t,e)?.set??(h&&e in t?_=>t[e]=_:void 0)}var u,d=!1;s?[u,d]=Gl(()=>t[e]):u=t[e],u===void 0&&i!==void 0&&(u=l(),c&&(yl(),c(u)));var p;if(p=()=>{var _=t[e];return _===void 0?l():(o=!0,_)},(n&Ml)===0)return p;if(c){var g=t.$$legacy;return(function(_,b){return arguments.length>0?((!b||g||d)&&c(b?p():_),_):p()})}var y=!1,v=((n&Al)!==0?ei:So)(()=>(y=!1,p()));s&&f(v);var m=q;return(function(_,b){if(arguments.length>0){const S=b?f(v):s?te(_):_;return A(v,S),y=!0,a!==void 0&&(a=S),_}return $e&&y||(m.f&Ee)!==0?v.v:f(v)})}function $o(t){we===null&&hl(),X(()=>{const e=Rt(t);if(typeof e=="function")return e})}const Kc="5";typeof window<"u"&&((window.__svelte??={}).v??=new Set).add(Kc);function w(t,e=0){return{re:t,im:e}}function Z(t,e){return w(t.re*e.re-t.im*e.im,t.re*e.im+t.im*e.re)}function Me(t,e){return w(t.re+e.re,t.im+e.im)}function wt(t,e){return w(t.re-e.re,t.im-e.im)}function wr(t){return w(-t.re,-t.im)}function ns(t){return w(t.re,-t.im)}function ea(t,e){return t.re*e.re+t.im*e.im}function qe(t){return ea(t,t)}function ta(t){return Math.hypot(t.re,t.im)}function Be(t,e){const n=qe(e);return w(ea(t,e)/n,(e.re*t.im-e.im*t.re)/n)}function Et(t,e){return w(t.re*e,t.im*e)}function Zc(t,e){return w(t.re/e,t.im/e)}function na(t){if(t.im===0&&t.re<=0)return w(0,Math.sqrt(-t.re));const e=ta(t),n=Math.sqrt(.5/(e+t.re));return w((t.re+e)*n,t.im*n)}function Qc(t){return Z(t,t)}function ia(t,e=0){return Math.abs(t.re)<=e&&Math.abs(t.im)<=e}function ai(t,e){return t.re===e.re&&t.im===e.im}function sa(t,e){return t===void 0||e===void 0?t===e:ai(t,e)}function Ln(t,e){const n=Math.atan2(t.im,t.re)*e;return Et(w(Math.cos(n),Math.sin(n)),ta(t)**e)}function ye(t,e){return[Me(Z(t[0],e[0]),Z(t[1],e[2])),Me(Z(t[0],e[1]),Z(t[1],e[3])),Me(Z(t[2],e[0]),Z(t[3],e[2])),Me(Z(t[2],e[1]),Z(t[3],e[3]))]}function li(t){return wt(Z(t[0],t[3]),Z(t[1],t[2]))}function Jc(t){return Me(t[0],t[3])}function $c(t){return qe(li(t))<1e-20}function Qe(t){const e=li(t);return[Be(t[3],e),Be(wr(t[1]),e),Be(wr(t[2]),e),Be(t[0],e)]}function qt(){return[w(1,0),w(0,0),w(0,0),w(1,0)]}function br(t,e){const n=Zc(Jc(t),2),i=wt(Qc(n),li(t)),s=na(i);let r,a;if(qe(s)<=1e-14*qe(n))r=Et(Ln(n,e-1),e),a=Et(Ln(n,e),1-e);else{const o=Ln(Me(n,s),e),l=Ln(wt(n,s),e);r=Be(wt(o,l),Et(s,2)),a=wt(o,Z(r,Me(n,s)))}return[Me(Z(r,t[0]),a),Z(r,t[1]),Z(r,t[2]),Me(Z(r,t[3]),a)]}function Xt(t){const e=na(li(t));return[Be(t[0],e),Be(t[1],e),Be(t[2],e),Be(t[3],e)]}function ms(t,e){return t.every((n,i)=>ai(n,e[i]))}function mn(t,e){return t.length===e.length&&t.every((n,i)=>ms(n,e[i]))}function gs(t){return t.flatMap(e=>[e.re,e.im])}function zn(t,e=0){return[0,2,4,6].map(n=>w(t[e+n],t[e+n+1]))}function ef(t,e){if(ia(t[3-e]))return;const n=e===0||e===3,i=n?Z(t[1],t[2]):Z(t[0],t[3]);return Be(w(i.re+(n?1:-1),i.im),t[3-e])}function Kt(t,e,n){return{x:t,y:e,z:n}}function vt(t,e){return Kt(t.x+e.x,t.y+e.y,t.z+e.z)}function ue(t,e){return Kt(t.x*e,t.y*e,t.z*e)}function tf(t){return t.x*t.x+t.y*t.y+t.z*t.z}function dt(t){return Math.sqrt(tf(t))}function Je(t){return ue(t,1/dt(t))}function mt(t,e){return t.x*e.x+t.y*e.y+t.z*e.z}function kn(t,e){return Kt(t.y*e.z-t.z*e.y,t.z*e.x-t.x*e.z,t.x*e.y-t.y*e.x)}function ra(t){let e,n=!1;return X(()=>{const i=t.read();n&&t.equal(i,e)||(e=i,n=!0,t.sync(i))}),{emit(i){e=i,t.write(i)}}}const nf={reject:{kind:"reject"},accept:{kind:"accept"},emit:t=>({kind:"emit",value:t})};function sf(t){let e=O(""),n="";return{get text(){return f(e)},set text(i){A(e,i,!0)},set(i){A(e,i,!0),n=i},validate(){const i=t.parse(f(e),nf);if(i.kind==="reject"){A(e,n,!0);return}n=f(e),i.kind==="emit"&&t.onEmit(i.value)}}}const rf=/^\s*([+-]?\s*(\d+(\.\d*)?|\.\d+)?)?\s*([+-]?\s*(\d+(\.\d*)?|\.\d+)?i?)?\s*$/,of=/^\s*(((?<re_sign>[+-])?\s*(?<re>\d+(\.\d*)?|\.\d+))\s*((?<im_sign>[+-])\s*(?<im>\d+(\.\d*)?|\.\d+)?\s*(?<has_imag>i))?|(?<im_sign2>[+-]?)?\s*(?<im2>\d+(\.\d*)?|\.\d+)?\s*(?<has_imag2>i))\s*$/;var af=K("<input/>");function lf(t,e){It(e,!0);let n=oi(e,"value",31,()=>te(w(0))),i=Xc(e,["$$slots","$$events","$$legacy","value"]);function s(d,p){const g=d==="-"?-1:1;return p?g*parseFloat(p):g}function r(d){const p=of.exec(d)?.groups;if(!p)return w(0);if(p.re){const g=s(p.re_sign,p.re);return p.has_imag?w(g,s(p.im_sign,p.im)):w(g)}return p.has_imag2?w(0,s(p.im_sign2,p.im2)):w(0)}function a(d){const p=Math.min(2,d.toString().split(".")[1]?.length??0);return d.toFixed(p)}function o(d){return Math.abs(d)===1?`${d<0?"-":""}i`:`${a(d)}i`}function l(d){return ia(d)?"0":d.re===0?o(d.im):d.im===0?a(d.re):`${a(d.re)}${d.im>=0?"+":"-"}${o(Math.abs(d.im))}`}const c=sf({parse:(d,{reject:p,emit:g})=>d!==""&&!rf.test(d)?p:g(r(d)),onEmit:d=>h.emit(d)}),h=ra({read:()=>n(),write:d=>{n(d)},equal:sa,sync:d=>c.set(d===void 0?"":l(d))});var u=af();Vc(u,()=>({type:"text",autocapitalize:"off",autocorrect:"off",autocomplete:"off",spellcheck:"false",oninput:c.validate,...i}),void 0,void 0,void 0,void 0,!0),Hc(u,()=>c.text,d=>c.text=d),W(t,u),zt()}var cf=K('<div class="matrix-input-container svelte-1hm4t7x"><div class="matrix-bracket svelte-1hm4t7x"></div> <div class="matrix-input svelte-1hm4t7x"></div> <div class="matrix-bracket svelte-1hm4t7x"></div></div>');function ff(t,e){It(e,!0);let n=oi(e,"value",15);var i=cf(),s=N(P(i),2);nt(s,20,()=>[0,1,2,3],hn,(r,a)=>{{let o=G(()=>({selected:e.selected===a}));lf(r,{get class(){return f(o)},onfocus:()=>e.onfocus?.(a),onkeydown:l=>e.onkeydown?.(a,l),get value(){return n()[a]},set value(l){n(n()[a]=l,!0)}})}}),W(t,i),zt()}var hf=K('<button role="menuitem" tabindex="-1" class="svelte-1cmg47"> </button>'),uf=K('<div class="menu svelte-1cmg47" role="menu"></div>'),df=K('<div class="menu-button svelte-1cmg47"><button aria-haspopup="menu" class="svelte-1cmg47"> <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true" class="svelte-1cmg47"><path d="M1 1l4 4 4-4"></path></svg></button> <!></div>');function pf(t,e){It(e,!0);let n=oi(e,"disabled",3,!1),i=O(!1),s,r,a=O(void 0);X(()=>{f(i)&&f(a)?.firstElementChild?.focus()}),X(()=>{n()&&A(i,!1)});function o(y){A(i,!1),r.focus(),y.act()}function l(y){const v={ArrowDown:1,ArrowUp:-1}[y.key];if(f(i))if(v!==void 0){const m=[...f(a).children],_=m.indexOf(document.activeElement);m[(_+v+m.length)%m.length].focus()}else if(y.key==="Escape")A(i,!1),r.focus();else return;else{if(v===void 0||n())return;A(i,!0)}y.preventDefault(),y.stopPropagation()}const c=y=>y instanceof Node&&!s.contains(y);var h=df();jo("pointerdown",Wn,y=>{c(y.target)&&A(i,!1)});var u=P(h),d=P(u);Ut(u,y=>r=y,()=>r);var p=N(u,2);{var g=y=>{var v=uf();nt(v,21,()=>e.items,m=>m.name,(m,_)=>{var b=hf(),S=P(b);le(()=>se(S,f(_).name)),he("click",b,()=>o(f(_))),W(m,b)}),Ut(v,m=>A(a,m),()=>f(a)),le(()=>ve(v,"aria-label",e.label)),W(y,v)};st(p,y=>{f(i)&&y(g)})}Ut(h,y=>s=y,()=>s),le(()=>{u.disabled=n(),ve(u,"title",e.title),ve(u,"aria-expanded",f(i)),se(d,`${e.label??""} `)}),he("keydown",h,l),he("focusout",h,y=>{c(y.relatedTarget)&&A(i,!1)}),he("click",u,()=>A(i,!f(i))),W(t,h),zt()}ri(["keydown","focusout","click"]);const vf=new class{#e=ft(window.devicePixelRatio);#t(){const e=Sn(window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`),"change",()=>{A(this.#e,window.devicePixelRatio),e(),this.#t()})}constructor(){this.#t()}get current(){return f(this.#e),window.devicePixelRatio}},mf={name:"Dark",ui:{background:"#000",textColor:"#eee",border:"rgba(255, 255, 255, 0.6)",focusBorder:"#fff",thickBorder:"#fff",lightBorder:"rgba(255, 255, 255, 0.3)",githubImage:"github-mark-white.svg"},canvas:{foreground:"#aaaaaa",isometryColors:[["#ff0000","#ff6666"],["#3366ff","#5588ff"]],limitSetColors:[["#ff4d4d","#ffb02e"],["#4d7dff","#2ed3c6"]],domainColor:"#c9a2ff",axisColors:["#990000","#007700","#3333cc"]}},gf={name:"Light",ui:{background:"white",textColor:"#0d0d0d",border:"rgba(0, 0, 0, 0.6)",focusBorder:"rgb(0, 135, 255)",thickBorder:"rgba(0, 0, 0, 0.8)",lightBorder:"rgba(0, 0, 0, 0.2)",githubImage:"github-mark.svg"},canvas:{foreground:"#000000",isometryColors:[["#ff0000","#cc0000"],["#0000ff","#0000cc"]],limitSetColors:[["#e00000","#f08a00"],["#1440ff","#00a39a"]],domainColor:"#7b3fc4",axisColors:["#ff9999","#66ff66","#9999ff"]}},Tn=[gf,mf];let oa=O(te(Tn[0]));function Gt(){return f(oa)}const yf={"--ui-background":t=>t.ui.background,"--ui-textColor":t=>t.ui.textColor,"--ui-border":t=>t.ui.border,"--ui-focusBorder":t=>t.ui.focusBorder,"--ui-thickBorder":t=>t.ui.thickBorder,"--ui-lightBorder":t=>t.ui.lightBorder,"--isometry-1":t=>t.canvas.isometryColors[0][0],"--isometry-2":t=>t.canvas.isometryColors[1][0]};function wf(t){const e=Tn.find(i=>i.name===t)??Tn[0];A(oa,e,!0);const n=document.documentElement.style;for(const[i,s]of Object.entries(yf))n.setProperty(i,s(e))}const bf=typeof window<"u"?window:void 0;function xf(t){let e=t.activeElement;for(;e?.shadowRoot;){const n=e.shadowRoot.activeElement;if(n===e)break;e=n}return e}class _f{#e;#t;constructor(e={}){const{window:n=bf,document:i=n?.document}=e;n!==void 0&&(this.#e=i,this.#t=bo(s=>{const r=Sn(n,"focusin",s),a=Sn(n,"focusout",s);return()=>{r(),a()}}))}get current(){return this.#t?.(),this.#e?xf(this.#e):null}}new _f;function Sf(t){return typeof t=="function"}function xr(t,e){if(Sf(t)){const i=t();return i===void 0?e:i}return t===void 0?e:t}function gn(t,e,n,i){X(()=>{const s=xr(t);if(s==null)return;const r=xr(e);if(Array.isArray(r))for(const a of r)X(()=>Sn(s,a,n,i));else return Sn(s,r,n,i)})}function Ef(t){X(()=>()=>{t()})}function aa(t){let e,n;const i=a=>{n=requestAnimationFrame(i);const o=e;e=a,o!==void 0&&t(a-o)},s=()=>{n!==void 0&&(cancelAnimationFrame(n),n=void 0)},r=()=>{n===void 0&&(e=void 0,i(performance.now()))};return Ef(s),{start:r,stop:s}}function kf(t){let e=O(te({dragging:!1}));gn(window,"pointermove",i=>{!f(e).dragging||i.pointerId!==f(e).pointer||(f(e).mouse={x:i.clientX,y:i.clientY})}),gn(window,["pointerup","pointercancel"],i=>{f(e).dragging&&i.pointerId===f(e).pointer&&A(e,{dragging:!1},!0)});function n(i){f(e).dragging||(document.activeElement instanceof HTMLElement&&document.activeElement.blur(),A(e,{dragging:!0,pointer:i.pointerId,mouse:{x:i.clientX,y:i.clientY},data:t.onStart(i)},!0))}return{get state(){return f(e)},start:n}}function Tf(){let t=O(!1);return gn(window,"keydown",e=>{e.key==="Shift"&&A(t,!0)}),gn(window,"keyup",e=>{e.key==="Shift"&&A(t,!1)}),gn(window,["blur","visibilitychange"],()=>{A(t,!1)}),{get down(){return f(t)}}}function Af(t,e){let n=O(t);return X(()=>{const i=Rt(()=>f(n));A(n,e(i))}),{get value(){return f(n)}}}function Yn(t){return Float64Array.from(t.flatMap(gs))}function _r(t){return Array.from({length:t.length/8},(e,n)=>zn(t,8*n))}class yn{#e;#t;#n=!1;#o;constructor(e){this.#t=e}#s(){const e=new Worker(new URL(""+new URL("core.worker-B7IlyJw9.js",import.meta.url).href,import.meta.url),{type:"module"});return e.onmessage=({data:n})=>{this.#n=!1;const i=this.#o;this.#o=void 0,i&&this.request(i),this.#t(n)},e}request(e){if(this.#n){this.#o=e;return}this.#n=!0,this.#e??=this.#s(),this.#e.postMessage(e)}dispose(){this.#e?.terminate()}}const Oe=3,At=128,Ci=8,Mf=6,If=8,Se=At+1,Li=2,zf=100,Rf=.12,Pf=16,Di=240,Xn=t=>({re:(2*(t%Se)/At-1)*Oe,im:(1-2*Math.floor(t/Se)/At)*Oe}),Sr=({matrices:t,id:e,elt:n})=>JSON.stringify([e,n,t.map((i,s)=>i.map(({re:r,im:a},o)=>s===e&&o===n?0:[r,a]))]);class Er{#e;#t;#n;constructor({matrices:e,id:n,elt:i}){this.#t=e,this.#n=4*n+i;const s=Math.min(Math.max((navigator.hardwareConcurrency||4)-1,1),If);this.#e=Array.from({length:s},()=>{let r;const a=new yn(o=>r(o));return{ask:o=>new Promise(l=>{r=l,a.request(o)}),dispose:()=>a.dispose()}})}async test(e,n){const i=Yn(this.#t);let s=0;await Promise.all(this.#e.map(async r=>{for(;s<e.length;){const a=e.slice(s,s+=Mf),o=Float64Array.from(a.flatMap(c=>{const{re:h,im:u}=Xn(c);return[h,u]})),{discrete:l}=await r.ask({kind:"plot",matrices:i,entry:this.#n,points:o});a.forEach((c,h)=>n[c]=l[h])}}))}async land(e,n=!1){const i=[],s=new Set;let r=0,a=e.length,o;return await new Promise(l=>{const c=()=>{r>=a&&![...s].some(h=>h<a)&&l()};c();for(const h of this.#e)(async()=>{for(;r<a;){const u=r++;s.add(u);const[d,p]=e[u].map(Xn),g=Yn(this.#t);g.set([d.re,d.im],2*this.#n);const y=await h.ask({kind:"edge",matrices:g,entry:this.#n,to:p,any:n});s.delete(u),y.cusp&&i.push(u),y.value&&u<a&&([a,o]=[u,y.value]),c()}})()}),o||n?o:this.land(i.sort((l,c)=>l-c).slice(0,Pf).map(l=>e[l]),!0)}dispose(){for(const e of this.#e)e.dispose()}}async function Cf(t,e){const n=new Uint8Array(Se*Se).fill(Li),i=(r,a=At)=>{const o=Array.from({length:Math.floor(a/r)+1},(l,c)=>c*r);return o.flatMap(l=>o.map(c=>l*Se+c))},s=r=>e({row:Se,discrete:n.map((a,o)=>n[Math.round(Math.floor(o/Se)/r)*r*Se+Math.round(o%Se/r)*r])});await t.test(i(Ci),n),s(Ci);for(let r=Ci;r>1;r/=2){const a=r/2,o=[0,a,r].flatMap(c=>[0,a,r].map(h=>c*Se+h));let l=i(r,At-r);for(;;){const c=p=>new Set(o.map(g=>n[p+g]).filter(g=>g!==Li)).size>1,h=l.filter(c);if(h.length===0)break;const u=new Set(h);l=l.filter(p=>!u.has(p));const d=new Set(h.flatMap(p=>o.map(g=>p+g)).filter(p=>n[p]===Li));await t.test([...d],n)}for(const c of l)for(const h of o)n[c+h]=n[c];s(a)}return n}function Lf(t,e){const n=[],i=(a,o)=>Math.hypot(a.re-o.re,a.im-o.im);for(let a=0;a<e.length;a++)for(const[o,l]of[[a+1,a%Se<At],[a+Se,a<At*Se]]){if(!l||e[a]===e[o])continue;const[c,h]=[Xn(a),Xn(o)],u={re:(c.re+h.re)/2,im:(c.im+h.im)/2};n.push({edge:e[a]?[a,o]:[o,a],middle:u,distance:i(u,t)})}n.sort((a,o)=>a.distance-o.distance);const s=[],r=[];for(const a of n)(s.some(o=>i(o.middle,a.middle)<Rf)?r:s).push(a);return[s,r].flatMap(a=>a.slice(0,zf/2)).map(a=>a.edge)}function Df(t,e){let n=O(void 0),i=O(void 0),s=O(void 0),r;const a=G(()=>{if(f(n)===void 0)return!1;const _=t();return _!==void 0&&Sr(_)===f(n)});let o,l=O(void 0),c=O(void 0);const h=G(()=>{const _=t();return _?.matrices[_.id][_.elt]}),u=_=>f(a)&&_!==void 0&&f(h)!==void 0&&ai(_,f(h)),d=G(()=>u(f(l)));function p(){f(s)?.dispose(),A(s,void 0)}function g(){const _=t();if(!_)return;p(),A(i,void 0),A(n,Sr(_),!0);const b=A(s,new Er(_));o=Cf(b,S=>A(i,S)),o.then(p)}function y(){A(l,void 0),r?.dispose(),r=void 0}async function v(_){if(f(d))return;f(a)||g();const b=xn(t());if(!b)return;const{matrices:S,id:E,elt:I}=b,k=S[E][I];if(A(c,_?{at:k,message:"Already on the boundary"}:void 0),_)return;A(l,k);const x=await o;if(f(l)!==k||!f(d))return;r=new Er(b);const R=await r.land(Lf(k,x));if(!(f(l)!==k||!f(d))){if(y(),!R){A(c,{at:k,message:"No boundary to move to"});return}e(Array.from({length:Di+1},(z,T)=>{const C=T/Di,L=C*C*(3-2*C),V=T===Di?R:{re:k.re+(R.re-k.re)*L,im:k.im+(R.im-k.im)*L};return S.map((j,ke)=>ke===E?j.map((Pt,Jt)=>Jt===I?V:Pt):j)}))}}function m(){p(),A(i,void 0),A(n,void 0),y()}return X(()=>{f(s)&&!f(a)&&m()}),X(()=>{f(l)&&!f(d)&&y()}),X(()=>()=>{p(),y()}),{start:g,hide:m,move:v,cancel:y,get moving(){return f(d)},get message(){return f(d)?"Finding the boundary…":u(f(c)?.at)?f(c)?.message:void 0},get shown(){return f(a)?f(i):void 0},get on(){return f(a)}}}var Of=K('<div class="message svelte-1cep8g" role="status"> </div>'),Nf=K('<div class="plane-input svelte-1cep8g"><canvas class="svelte-1cep8g"></canvas> <!></div>');function Ff(t,e){It(e,!0);let n=O(0),i=O(0),s=O(te(w(0))),r=O(te(w(0))),a;function o(){const x=vf.current??1,[R,z]=[a.clientWidth,a.clientHeight].map(T=>Math.round(T*x));R===f(n)&&z===f(i)||(A(n,R,!0),A(i,z,!0),a.width=f(n),a.height=f(i))}const l=ra({read:()=>e.value,write:x=>{x!==void 0&&e.onchange?.(x)},equal:sa,sync:x=>A(s,A(r,x??w(0),!0),!0)}),c=90,h=.3,u=60;function d(x){return{x:(x.re+Oe)/(2*Oe)*f(n),y:f(i)-(x.im+Oe)/(2*Oe)*f(i)}}function p(x,R){return w(x/f(n)*2*Oe-Oe,(f(i)-R)/f(i)*2*Oe-Oe)}const g=aa(x=>{const R=1-Math.exp(-x/c),z=wt(f(r),f(s));qe(z)<1e-5?(A(s,f(r),!0),g.stop()):A(s,Me(f(s),Et(z,R)),!0),l.emit(f(s))});X(()=>{ai(f(s),f(r))||g.start()});const y=G(()=>{if(!e.plot)return;const{row:x,discrete:R}=e.plot,z=new OffscreenCanvas(x,x),T=z.getContext("2d");if(!T)return;const C=T.createImageData(x,x);T.fillStyle=Gt().ui.textColor,T.fillRect(0,0,1,1);const L=T.getImageData(0,0,1,1).data;return R.forEach((V,j)=>C.data.set([L[0],L[1],L[2],V?0:u],4*j)),T.putImageData(C,0,0),z});X(()=>{const x=a.getContext("2d");if(!x)return;const{ui:R}=Gt();if(x.clearRect(0,0,f(n),f(i)),f(y)){const[C,L]=[f(n),f(i)].map(V=>V/(f(y).width-1));x.drawImage(f(y),-C/2,-L/2,f(n)+C,f(i)+L)}const z=d(w(0));x.beginPath(),x.strokeStyle=R.lightBorder,x.lineWidth=window.devicePixelRatio,x.moveTo(0,z.y),x.lineTo(f(n),z.y),x.moveTo(z.x,0),x.lineTo(z.x,f(i)),x.stroke();const T=d(f(s));x.beginPath(),x.fillStyle=R.textColor,x.arc(T.x,T.y,3*window.devicePixelRatio,0,2*Math.PI),x.fill()});const v=Tf(),m=kf({onStart:()=>({startValue:f(s)})}),_=G(()=>{if(!m.state.dragging)return;const{mouse:x}=m.state,R=a.getBoundingClientRect(),z=(x.x-R.left)*window.devicePixelRatio,T=(x.y-R.top)*window.devicePixelRatio;return p(z,T)}),b=Af(void 0,x=>{if(!m.state.dragging||!v.down||!f(_))return;const R=m.state.data.startValue,z=Math.abs(f(_).re-R.re),T=Math.abs(f(_).im-R.im);return x==="x"&&T<=h||x==="y"&&z<=h?x:z>T?"x":"y"});X(()=>{if(!m.state.dragging||!f(_))return;const x=m.state.data.startValue;A(r,b.value==="x"?w(f(_).re,x.im):b.value==="y"?w(x.re,f(_).im):f(_),!0)}),X(o),$o(()=>{const x=new ResizeObserver(o);return x.observe(a),()=>x.disconnect()});var S=Nf(),E=P(S);Ut(E,x=>a=x,()=>a);var I=N(E,2);{var k=x=>{var R=Of(),z=P(R);le(()=>se(z,e.message)),W(x,R)};st(I,x=>{e.message&&x(k)})}he("pointerdown",E,function(...x){m.start?.apply(this,x)}),W(t,S),zt()}ri(["pointerdown"]);const qf=[[w(0),w(1),w(1),w(0)],[w(0),w(0,-1),w(0,1),w(0)],[w(1),w(0),w(0),w(-1)],[w(1),w(0),w(0),w(1)]];function Kn(t){const e=[t[0],t[2],t[1],t[3]].map(ns);return qf.flatMap(n=>{const[i,s,,r]=ye(ye(t,n),e);return[s.re,-s.im,(i.re-r.re)/2,(i.re+r.re)/2]})}function kr([t,e,n,i]){const s=Me(Z(t,ns(n)),Z(e,ns(i))),[r,a]=[qe(t)+qe(e),qe(n)+qe(i)],o=(r+a)/2;return ue(Kt(s.re,-s.im,(r-a)/2),1/(o+1))}function ys(t,{x:e,y:n,z:i},s=w(1)){const r=w(t);return[Me(r,Et(s,i)),Z(s,w(e,-n)),Z(s,w(e,n)),wt(r,Et(s,i))]}function Tr(t){return Xt(ys(1,t))}function la(t,e){return ys(Math.cos(e/2),Je(t),w(0,-Math.sin(e/2)))}function Bf(t,e,n){const[i,s]=[Je(t),Je(e)],r=1+mt(i,s);return r<1e-9?la(vt(n,ue(i,-mt(n,i))),Math.PI):Xt(ys(r,kn(i,s),w(0,-1)))}const Zt=Math.tan(Math.PI/8),Uf=.005,Gf=12,Ar=110,wn=(t,e)=>Math.hypot(t.x-e.x,t.y-e.y),ca=(t,e,n)=>Math.max(wn(t,n),1)/Math.max(wn(e,n),1);function fa(t){const e=t.deltaMode===WheelEvent.DOM_DELTA_LINE?16*t.deltaY:t.deltaY;return Math.min(Math.max(e,-120),120)*(t.ctrlKey?.01:.002)}function Mr(t,e,n){return vt(ue(t,Math.cos(n)),ue(kn(e,t),Math.sin(n)))}class Vf{forward=Kt(0,-1,0);up=Kt(1,0,0);height=2;enabled=!0;#e;#t;#n=new Map;#o={x:0,y:0};#s=0;#a=new AbortController;constructor(e,n){this.#e=e,this.#t=n;const i={signal:this.#a.signal};e.addEventListener("pointerdown",this.#h,i),e.addEventListener("pointermove",this.#l,i),e.addEventListener("pointerup",this.#f,i),e.addEventListener("pointercancel",this.#f,i),e.addEventListener("wheel",this.#p,{...i,passive:!1})}get right(){return kn(this.forward,this.up)}get distance(){return 1+this.height}get position(){return ue(this.forward,-this.distance)}update(e){const{x:n,y:i}=this.#o;if(this.#n.size>0||Math.hypot(n,i)<.005)return;const s=Math.exp(-e/Ar),r=Ar*(1-s);this.#r(n*r,i*r),this.#o={x:n*s,y:i*s}}stop(){this.#o={x:0,y:0}}get busy(){return this.#n.size>0}take(e,n){this.#n.set(e,n)}dispose(){this.#a.abort()}#r(e,n){const s=2*Zt/this.#e.clientHeight*this.height*(1+Math.min(this.height,1)),r=this.right;this.forward=Je(Mr(this.forward,this.up,-e*s)),this.up=Je(Mr(this.up,r,-n*s)),this.forward=Je(kn(this.up,this.right)),this.#t()}#i(e){this.height=Math.min(Math.max(this.height*e,Uf),Gf),this.#t()}#h=e=>{this.enabled&&(this.#e.setPointerCapture(e.pointerId),this.#n.set(e.pointerId,{x:e.clientX,y:e.clientY}),this.#o={x:0,y:0},this.#s=e.timeStamp)};#l=e=>{const n=this.#n.get(e.pointerId);if(!n)return;const i={x:e.clientX,y:e.clientY},s=[...this.#n].find(([c])=>c!==e.pointerId)?.[1];if(this.#n.set(e.pointerId,i),s)return this.#i(ca(n,i,s));const[r,a]=[i.x-n.x,i.y-n.y],o=Math.max(e.timeStamp-this.#s,1);this.#s=e.timeStamp;const l=1-Math.exp(-o/40);this.#o.x+=(r/o-this.#o.x)*l,this.#o.y+=(a/o-this.#o.y)*l,this.#r(r,a)};#f=e=>{this.#n.delete(e.pointerId),e.timeStamp-this.#s>60&&(this.#o={x:0,y:0}),this.#t()};#p=e=>{this.enabled&&(e.preventDefault(),this.#i(Math.exp(fa(e))))}}const H=(t,e)=>t[0]*e[0]+t[1]*e[1]+t[2]*e[2]-t[3]*e[3],Ne=(t,e,n)=>t.map((i,s)=>i+n*e[s]),$=(t,e)=>t.map(n=>n*e),Nt=(t,e)=>t.slice(4*e,4*e+4),pt=(t,e)=>[0,1,2,3].map(n=>t[n]*e[0]+t[4+n]*e[1]+t[8+n]*e[2]+t[12+n]*e[3]),We=(t,e)=>[0,1,2,3].flatMap(n=>pt(t,Nt(e,n))),Hf=t=>[t[0],t[1],t[2],-t[3]],Wf=[1,.72,.1],jf=[1,.05,.55];function ha(t){const e=new Float64Array(t.faces),n=Array.from({length:e.length/18},(s,r)=>[...e.subarray(18*r,18*r+18)]),i=n.map(s=>({normal:s.slice(0,4),pairing:Kn(zn(s,4)),color:s.slice(12,15),number:s[15],first:s[17]===1}));return n.forEach((s,r)=>i[r].pair=i[s[16]]),i}const Ke="FRGPLQ4kah2t&?eg£€¶ξ",Yf=.42,Xf=.6,Kf=.85;function Zf(t,e,n){const i=[...t.map(o=>o.normal),...n.map(o=>$(o,1/Math.sqrt(1-o[3]**2)))],s=[],r=new Set,a=t.filter(o=>o.first&&o.pair&&e.has(o)).sort((o,l)=>o.number-l.number);for(const o of a){const{normal:l,pairing:c}=o,h=E=>Ne(E,l,-H(E,l)),u=E=>$(E,1/Math.sqrt(-H(E,E))),d=E=>$(E,1/Math.sqrt(H(E,E)));let p=u(h([...e.get(o),1]));const g=o.pair===o;g&&(p=u(h(Ne(p,pt(c,p),1))));const y=E=>Ne(h(E),p,H(h(E),p)),v=[[1,0,0,0],[0,0,1,0],[0,1,0,0]].map(y).map(E=>g?Ne(E,pt(c,E),1):E),m=d(v.find(E=>H(E,E)>.1)??v.reduce((E,I)=>H(I,I)>H(E,E)?I:E));let _=d([[1,0,0,0],[0,1,0,0],[0,0,1,0]].map(y).map(E=>Ne(E,m,-H(E,m))).reduce((E,I)=>H(I,I)>H(E,E)?I:E));ua([_,m,l,p])<0&&(_=$(_,-1));let b=g?Xf:Yf;for(const[E,I]of[[l,p],[o.pair.normal,pt(c,p)]])for(const k of i){const x=H(E,k);if(k===E||x*x>1-1e-6)continue;const R=-H(k,I)/Math.sqrt(1-x*x);b=Math.min(b,Kf*R/Math.sqrt(1+R*R))}if(!(b>.001))continue;if(g){s.push({face:o,middle:p,right:_,up:m,size:b,mirrored:!1,shape:Ke.length});continue}r.size===Ke.length&&r.clear();let S=o.number%Ke.length;for(;r.has(S);)S=(S+1)%Ke.length;r.add(S),s.push({face:o,middle:p,right:_,up:m,size:b,mirrored:!1,shape:S}),s.push({face:o.pair,middle:pt(c,p),right:pt(c,_),up:pt(c,m),size:b,mirrored:!0,shape:S})}return s}function ua(t){return t.length===1?t[0][0]:t[0].reduce((e,n,i)=>e+(i%2?-n:n)*ua(t.slice(1).map(s=>s.filter((r,a)=>a!==i))),0)}const Dn=256;function Qf(t){const e=Math.log2(Dn)-2,n=t.createTexture({size:[Dn,Dn,Ke.length+1],format:"rgba8unorm",mipLevelCount:e,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});for(let i=0;i<e;i++){const s=Dn>>i;for(let r=0;r<=Ke.length;r++){const a=new OffscreenCanvas(s,s),o=a.getContext("2d");if(o.fillRect(0,0,s,s),o.setTransform(s/2,0,0,s/2,s/2,s/2),o.fillStyle=o.strokeStyle="white",r<Ke.length){o.font="bold 1.7px sans-serif";const l=o.measureText(Ke[r]);o.fillText(Ke[r],(l.actualBoundingBoxLeft-l.actualBoundingBoxRight)/2,(l.actualBoundingBoxAscent-l.actualBoundingBoxDescent)/2)}else{o.lineWidth=.13,o.setLineDash([.26,.17]),o.beginPath(),o.moveTo(0,-.95),o.lineTo(0,.95),o.stroke(),o.setLineDash([]),o.beginPath(),o.moveTo(-.6,0),o.lineTo(.6,0),o.stroke();for(const l of[-1,1])o.beginPath(),o.moveTo(.92*l,0),o.lineTo(.5*l,-.3),o.lineTo(.5*l,.3),o.fill()}t.queue.copyExternalImageToTexture({source:a},{texture:n,mipLevel:i,origin:[0,0,r]},[s,s])}}return n}const Jf=""+new URL("h3_core-CIvM-Zb9.wasm",import.meta.url).href,Ir={tree:["vertices","edges","generators"],domain:["steps","words","cancellations","grid","points","letters","outline","openings","cuts","faces","class","base","faceWords"],inside:["frames","pieces","neighbors","exits","steps","nearby","sky","ruler","signs","walls","scene","other"],path:["path"],camera:["frame","exits","steps","ranges","lists"]};async function $f(){const t=await(await fetch(Jf)).arrayBuffer(),{instance:e}=await WebAssembly.instantiate(t);return e.exports}function eh(t,e){const n=Object.keys(Ir).indexOf(e);return Object.fromEntries(Ir[e].map((i,s)=>[i,new Uint8Array(t.memory.buffer,t.part_ptr(n,s),t.part_len(n,s))]))}const zr={vertex:[11,24],edge:[6,14]},th=16,nh=3,ih=60,sh=.05,rh=.98,Rr=1e4,oh=["ew-resize","nwse-resize","ns-resize","nesw-resize"],Pr=t=>Math.round(t*Rr)/Rr||0,ah=t=>t.map(e=>w(Pr(e.re),Pr(e.im))),lh=t=>t.map(({re:e,im:n})=>w(e,n));class ch{held;shown=[];onchange;ondone;#e;#t;#n;#o;#s=[];#a;#r;#i=new AbortController;constructor(e,n,i,s){this.#e=e,this.#t=n,this.#n=i,this.#o=s;const r={signal:this.#i.signal,capture:!0};e.addEventListener("pointerdown",this.#T,r),e.addEventListener("pointermove",this.#b,r),e.addEventListener("pointerup",this.#I,r),e.addEventListener("pointercancel",this.#I,r),e.addEventListener("pointerleave",()=>{this.#r=void 0,this.update()},r)}get dragging(){return this.#a!==void 0}dispose(){this.#i.abort()}set gens(e){this.#s=e.map(lh);const n=this.#a;n&&!(e.length===n.gens.length&&ms(e[n.handle.isometry],n.last??n.gens[n.handle.isometry]))&&(this.#a=void 0)}update(){if(this.#a)return;const e=this.#r&&this.#d(this.#r,!1);JSON.stringify(e)!==JSON.stringify(this.held)&&this.#h(e)}#h(e){this.held=e,this.#e.style.cursor=e?e.part==="vertex"?"grab":this.#l(e):"",this.#o()}#l(e){const{x:n,y:i}=this.#S(this.#p(e));return oh[(Math.round(Math.atan2(i,n)/(Math.PI/4))%4+4)%4]}#f({isometry:e,inverse:n}){const i=Xt(this.#s[e]);return n?Qe(i):i}#p(e){return kr(this.#f(e))}get#w(){return 2*Zt/this.#e.clientHeight}#v(e){const n=this.#e.getBoundingClientRect();return{x:e.clientX-n.x-n.width/2,y:e.clientY-n.y-n.height/2}}#u(e){const{right:n,up:i,forward:s,distance:r}=this.#t,a=(mt(e,s)+r)*this.#w;return{x:mt(e,n)/a,y:-mt(e,i)/a}}#S(e){const n=this.#u(e),i=Math.hypot(n.x,n.y);return{x:-n.y/i,y:n.x/i}}#d(e,n){if(!this.#n())return;const i=this.#s.flatMap((o,l)=>(this.shown[l]?[!1,!0]:[]).map(c=>{const h={isometry:l,inverse:c,part:"vertex"};return{handle:h,p:this.#p(h)}})).filter(({p:o})=>dt(o)>.001).map(({handle:o,p:l})=>({handle:o,end:this.#u(l)})),s=(o,l)=>o.filter(c=>c.distance<=l).sort((c,h)=>c.distance-h.distance)[0]?.handle,r=s(i.map(({handle:o,end:l})=>({handle:o,distance:wn(l,e)})),zr.vertex[+n]);if(r||Math.hypot(e.x,e.y)<th)return r;const a=i.map(({handle:o,end:l})=>{const c=(e.x*l.x+e.y*l.y)/(l.x**2+l.y**2),h=c>0&&c<1?wn({x:c*l.x,y:c*l.y},e):1/0;return{handle:{...o,part:"edge"},distance:h}});return s(a,zr.edge[+n])}#T=e=>{if(this.#a)return this.#E(this.#a);if(e.button!==0||this.#t.busy)return;const n=this.#v(e),i=this.#d(n,e.pointerType==="touch");if(!i)return;e.stopImmediatePropagation(),this.#t.stop(),this.#e.setPointerCapture(e.pointerId);const s=this.#f(i),r=kr(s),{right:a,up:o,forward:l}=this.#t,c=this.#S(r),h=kn(r,ue(l,-1)),u=Math.sign(mt(h,vt(ue(a,c.x),ue(o,-c.y))))||1;this.#a={pointer:e.pointerId,at:{x:e.clientX,y:e.clientY},handle:i,gens:this.#s,start:n,m:s,vertex:r,across:c,way:u},this.#h(i),i.part==="vertex"&&(this.#e.style.cursor="grabbing")};#E(e){this.#a=void 0,e.last&&this.onchange?.(e.gens),this.#t.take(e.pointer,e.at),this.#h(void 0)}#b=e=>{const n=this.#a,i=this.#v(e);if(!n)return this.#r=e.buttons===0&&e.pointerType!=="touch"?i:void 0,this.update();if(e.pointerId!==n.pointer)return;e.stopImmediatePropagation(),n.at={x:e.clientX,y:e.clientY};const{handle:s,start:r}=n;if(!n.last&&wn(r,i)<nh)return;const a=ye(s.part==="vertex"?this.#_(n,i):this.#C(n,i),n.m);n.last=ah(s.inverse?Qe(a):a),this.onchange?.(this.#s.map((o,l)=>l===s.isometry?n.last:o))};#I=e=>{const n=this.#a;e.pointerId===n?.pointer&&(e.stopImmediatePropagation(),this.#a=void 0,this.#r=e.pointerType==="touch"?void 0:this.#v(e),n.last&&this.ondone?.(n.gens),this.#h(this.#r&&this.#d(this.#r,!1)))};#_({start:e,vertex:n},i){const{right:s,up:r,forward:a,distance:o}=this.#t,l=mt(n,a),c=(l+o)*this.#w;let h=vt(vt(n,ue(a,-l)),vt(ue(s,(i.x-e.x)*c),ue(r,(e.y-i.y)*c)));const u=Math.max(rh,dt(n)),d=Math.sqrt(Math.max(u**2-l**2,0));dt(h)>d&&(h=ue(Je(h),d));let p=vt(h,ue(a,l));const g=Math.min(sh,dt(n));return dt(p)<g&&(p=ue(dt(p)>1e-9?Je(p):Je(n),g)),ye(Tr(p),ye(Bf(n,p,a),Qe(Tr(n))))}#C({start:e,vertex:n,across:i,way:s},r){const a=(r.x-e.x)*i.x+(r.y-e.y)*i.y;return la(n,s*a/ih)}}class fh{#e;constructor(e){this.#e=e}#t(e){const n=this.#e.camera_input(e.length);new Float64Array(this.#e.memory.buffer,n,e.length).set(e)}load(e){this.#t(new Float64Array(e)),this.#e.camera_load()}move(e){return this.#t(e),{start:this.#e.camera_move(),...eh(this.#e,"camera")}}}const hh=4,Cr=8,[be,xe]=[1024,640];function uh(t){const n=new OffscreenCanvas(be,xe).getContext("2d"),[i,s]=["#1c1a17","#ffc21a"],r=(c,h,u,d)=>{n.fillStyle=c,n.beginPath(),n.roundRect((1-h)*be/2,(xe-u*be)/2,h*be,u*be,d*be/2),n.fill()};n.fillStyle=s,n.fillRect(0,0,be,xe),n.fillStyle=i;for(let c=-xe;c<be;c+=136)n.beginPath(),n.moveTo(c,xe),n.lineTo(c+68,xe),n.lineTo(c+68+xe,0),n.lineTo(c+xe,0),n.fill();r(i,.838,.463,.068),r(s,.812,.437,.042),n.fillStyle=i,n.textAlign="center",n.textBaseline="middle";const a=(c,h)=>{n.font='900 100px "Arial Black", "Helvetica Neue", Arial, sans-serif';const u=Math.min(165,100*.71*be/n.measureText(c).width);n.font=n.font.replace("100px",`${u}px`),n.fillText(c,be/2,h)};a("UNDER",.375*xe),a("CONSTRUCTION",.635*xe);const o=t.createTexture({size:[be,xe],mipLevelCount:Cr,format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});let l=n.getImageData(0,0,be,xe).data;for(let c=0;c<Cr;c++){const[h,u]=[be>>c,xe>>c];if(c>0){const d=l;l=new Uint8ClampedArray(4*h*u);for(let p=0;p<u;p++)for(let g=0;g<h;g++)for(let y=0;y<4;y++){const v=4*(2*p*2*h+2*g)+y;l[4*(p*h+g)+y]=(d[v]+d[v+4]+d[v+8*h]+d[v+8*h+4])/4}}t.queue.writeTexture({texture:o,mipLevel:c},l,{bytesPerRow:4*h},[h,u])}return o}const dh=`// Draws the quotient of hyperbolic space by the group, as seen from inside it.
//
// Each pixel's line of sight is followed through the Dirichlet domain. Where it leaves through
// a face, it comes back in through the face paired with that one, and carries on. Points are on
// the hyperboloid (x, y, z, t) with t² - x² - y² - z² = 1.
//
// The ray from P in the direction D (a unit tangent there) goes from F = P - D to E = P + D at
// infinity. After a distance s it is at (E e^s + F e^-s) / 2, or at ((2 - w) E + w F) / 2 without the
// scale, where 1 - w is tanh s. So it meets a plane where a linear function of w is 0, and w is
// still accurate when it is far away.
//
// E and F are kept as pairs of complex numbers, which isometries act on as complex matrices. The
// rounding error from moving a ray by a distance d is then e^d times that of a number. For points,
// it would be e^2d times.

// Matches the uniforms in inside.ts.
struct Inside {
  background: vec3f,
  // Size of a pixel at distance 1 along the view direction.
  pixel: f32,
  foreground: vec3f,
  // How many planes a ray can leave by: the faces, and the walls in front of unfinished parts.
  planeCount: u32,
  viewport: vec2f,
  // How many surfaces the sky is made of.
  surfaceCount: u32,
  // The vertex of the tree, with t negated.
  vertex: vec4f,
  // How many of the openings are unfinished. They come first.
  unfinishedCount: u32,
  // cosh of how far from the middle an unfinished opening is walled off, or 0 if the domain is
  // finished.
  reach: f32,
  // Where to find the lists of the other openings that could be nearest, in nearby.
  arcLists: u32,
  signCount: u32,
  signs: array<Sign, 4>,
}

// A sign screwed to the wall in front of an unfinished part.
struct Sign {
  // Moves the place it is at to the origin, with the sign facing along z.
  toSign: mat2x4f,
  // Half of its width, and cosh of how close it gets to the middle of the domain. The rest of its shape is
  // in proportion to the width. Then tanh of the radius if the wall is a sphere, or 0 if it is flat.
  size: vec4f,
}

// Matches Opening in wasm/src/openings.rs.
struct Opening {
  plane: vec4f,
  arc: vec4f,
  unfinished: vec4f,
}

// Somewhere to measure positions from: the camera, or a point on a face. Numbers stay small near it,
// so rounding errors do too. A long face has several of these. Gluing two faces takes the frame of one to
// the frame of the other, so going through a face doesn't change a position in its frame.
struct Frame {
  // Isometries are complex matrices, with a row in each column of these.
  toDomain: mat2x4f,
  // The rest is for a face, seen from its frame.
  // The product of the plane with a point is sinh of the distance outside the face.
  plane: vec4f,
  // The color shared with the paired face, and sin²(θ/2) if going through it is a rotation by θ.
  color: vec4f,
  // That rotation.
  turn: mat2x4f,
  // Where the planes that meet it start and end in the list of neighbors. The other frames of the face
  // come after them, and then the cusps it leads into, with the ends of those here too.
  neighbors: vec4f,
  // The frame to carry on in from the other side.
  next: f32,
}

struct Step {
  toFace: mat2x4f,
  // The nearest frame of that face, or -1 if there is no way through.
  face: f32,
}

// A piece of a loop, or of the axis of a rotation, inside the domain.
struct Piece {
  // The ends at infinity of the line through it, as pairs of complex numbers. If one point on it is P,
  // with the unit tangent D, these are for P + D and P - D.
  ahead: vec4f,
  behind: vec4f,
  // The last entry is the radius.
  color: vec4f,
  // Where it ends each way, as tanh of the distance from P.
  ends: vec2f,
}

@group(0) @binding(0) var<uniform> inside: Inside;
// The camera's comes first.
@group(0) @binding(1) var<storage, read> frames: array<Frame>;
@group(0) @binding(2) var<storage, read> pieces: array<Piece>;
// How long the same length is at each place in the sky, on an octahedral map, then the color of the sky if it
// has no edges, and that of the surface that each of the openings is part of.
@group(0) @binding(3) var<storage, read> sky: array<u32>;

@group(0) @binding(6) var<storage, read> openings: array<Opening>;
// For each frame, the planes that meet its face near there. Then for each of the face's other frames,
// nearest first, where it is, with t negated, the matrix taking this frame to it, and its number. Then
// the cusps: see skipWalls.
@group(0) @binding(7) var<storage, read> neighbors: array<vec4f>;
// For each frame, all of the planes, by how close they get to it. So those too far away for a ray
// can be skipped.
@group(0) @binding(8) var<storage, read> exits: array<vec4f>;
// What takes the frame to that of each of those.
@group(0) @binding(9) var<storage, read> steps: array<Step>;
// For each frame and each cell of the directions from it, the start and end of a list in here of
// the planes that a ray going there could leave by. Then the same for the pieces it could meet.
@group(0) @binding(10) var<storage, read> nearby: array<u32>;
@group(0) @binding(11) var signPicture: texture_2d<f32>;
@group(0) @binding(12) var signSampler: sampler;

// There is a version of the shader for each of these, as that is a lot faster than checking them.
// How many rays there are along each side of a pixel.
override SAMPLES: u32 = 1;
// Whether the domain is unfinished.
override UNFINISHED: bool = false;
// Whether it has many small faces, as unfinished ones do.
override MANY_FACES: bool = false;

// Matches ruler.rs.
const RULER_SIZE = 65.0;
// These match frames.rs.
const GRID = 3;
const CELLS = 6 * GRID * GRID;
const HEADER = 4 * CELLS;
const ARC_GRID = 8;
const MAX_CROSSINGS = 64;
// How far the dark line along an edge goes on each side of it, and then the color of the face.
const EDGE = 0.022;
const BAND = 0.07;
// This matches inside.ts.
const AXIS_RADIUS = 0.0286;
const DISTANCE_STEPS = 256.0;
// Rays that miss the sky by less than this only just miss it, as an angle.
const GRAZES = 0.01;
// How far the band in the color of a face goes on each side of the edge of the sky, for a length there of 1.
// It never looks wider than the other one, as an angle from the camera.
const SKY_BAND = 0.04;
const WIDEST_BAND = 0.056;
// The dark line in the middle of the band is this part of it.
const SKY_LINE = 0.12;
// Outlines blend together where they are only a few times further apart than this, as an angle. It is
// about a pixel while moving, and doesn't change for the sharper picture after that, so that they look
// the same.
const OUTLINE_GAP = 0.0027;
const VERTEX_RADIUS = 0.075;
// How far you can see. It is less in an unfinished domain, as there are so many faces in the way.
const VISIBILITY = 4.2;
const VISIBILITY_UNFINISHED = 6.0;
// How quickly the space behind a face tints the light, and the most that its lines can, for each unit of
// distance. So how far you can see doesn't depend on how many faces are in the way.
const TINT = 0.14;
const DENSITY = 20.0;
// Rays fade out, and stop when they are this faint. They stop sooner if there are many faces, and an
// unfinished domain has the most.
const FAINT = 0.02;
const FAINT_MANY = 0.1;
const FAINT_UNFINISHED = 0.15;
const AXIS_COLOR = vec3f(1.0, 0.72, 0.1);
// Matches UNFINISHED_COLOR in faces.ts.
const WALL_COLOR = vec3f(1.0, 0.05, 0.55);
// The shape of a sign, and how wide its picture is. These match signs.ts.
const SIGN_HEIGHT = 0.625;
const SIGN_PIXELS = 1024.0;
// Its parts, for a half width of 1: a board with a panel set into it, and screws at the corners. The first
// two are half sizes, with the radius of the corners, and the heights are above the wall.
const SIGN_BOARD = vec3f(1.0, SIGN_HEIGHT, 0.14);
const SIGN_PANEL = vec3f(0.83, 0.455, 0.06);
const BOARD_TOP = 0.08;
const PANEL_TOP = 0.045;
const SCREW_AT = vec2f(0.913, 0.538);
const SCREW_RADIUS = 0.046;
const SCREW_TOP = 0.103;
const METAL = vec3f(0.6, 0.62, 0.66);

@vertex
fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

fn lorentz(a: vec4f, b: vec4f) -> f32 {
  return dot(a.xyz, b.xyz) - a.w * b.w;
}

fn times(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

// Moves a point at infinity, given as a pair of complex numbers.
fn act(m: mat2x4f, s: vec4f) -> vec4f {
  return vec4f(times(m[0].xy, s.xy) + times(m[0].zw, s.zw), times(m[1].xy, s.xy) + times(m[1].zw, s.zw));
}

// Minus the product of two such points. It is found without subtracting anything large, so it is
// accurate even if they are close together.
fn apart(a: vec4f, b: vec4f) -> f32 {
  let d = times(a.xy, b.zw) - times(a.zw, b.xy);
  return 0.5 * dot(d, d);
}

// Such a point as (x, y, z, t) with x² + y² + z² = t². See lorentz in h3-math.ts.
fn atInfinity(s: vec4f) -> vec4f {
  let a = dot(s.xy, s.xy);
  let b = dot(s.zw, s.zw);
  return vec4f(dot(s.xy, s.zw), s.x * s.w - s.y * s.z, 0.5 * (a - b), 0.5 * (a + b));
}

// Where a direction is on an octahedral map of the sphere, from 0 to 1.
fn onMap(v: vec3f) -> vec2f {
  var p = v.xy / (abs(v.x) + abs(v.y) + abs(v.z));
  if (v.z < 0.0) { p = (1.0 - abs(p.yx)) * select(vec2f(-1.0), vec2f(1.0), p >= vec2f(0.0)); }
  return p * 0.5 + 0.5;
}

// Lays the picture over the canvas. It uses the top left of its texture.
@group(0) @binding(4) var picture: texture_2d<f32>;
@group(0) @binding(5) var smooth_sampler: sampler;

@fragment
fn show(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let size = vec2f(textureDimensions(picture));
  let scale = inside.viewport.y / size.y;
  let texel = clamp(position.xy * scale, vec2f(0.5), inside.viewport - 0.5);
  return textureSampleLevel(picture, smooth_sampler, texel / size, 0.0);
}

// How long the same length is at each place in the sky, as an angle from the middle of the domain. See
// ruler.rs.
fn skyLength(v: vec3f) -> f32 {
  let place = onMap(v) * (RULER_SIZE - 1.0);
  let corner = clamp(floor(place), vec2f(0.0), vec2f(RULER_SIZE - 2.0));
  let part = place - corner;
  let at = u32(corner.y * RULER_SIZE + corner.x);
  let below = at + u32(RULER_SIZE);
  return mix(
    mix(bitcast<f32>(sky[at]), bitcast<f32>(sky[at + 1u]), part.x),
    mix(bitcast<f32>(sky[below]), bitcast<f32>(sky[below + 1u]), part.x),
    part.y);
}

// How far away to draw the sky. A ray that only just gets past a face goes very far first, and would be a
// speck of fog. So this isn't much further than the middle of this copy of the domain is.
// Where the sky is too narrow to see, it is as far away as where the walls beside it seem to meet, so that it
// matches the rays that go through those.
fn skyAway(travelled: f32, across: f32, detail: f32, scale: f32) -> f32 {
  let meet = 0.5 * (1.0 - detail) * max(-log(across * scale), 0.0);
  return min(travelled + meet, max(travelled - log(scale), 0.0) + 3.0);
}

// How much of a pixel this wide, centred at d, is within r of 0.
fn covered(d: f32, r: f32, width: f32) -> f32 {
  return clamp((min(d + 0.5 * width, r) - max(d - 0.5 * width, -r)) / width, 0.0, 1.0);
}

fn fog(distance: f32) -> f32 {
  let x = distance / select(VISIBILITY, VISIBILITY_UNFINISHED, UNFINISHED);
  return exp(-x * x);
}

// How much something shows at this distance. It fades out by where the ray would stop, so that
// there isn't an edge there.
fn clearness(distance: f32, through: f32, faint: f32) -> f32 {
  let clear = fog(distance);
  return clear * smoothstep(faint, 2.0 * faint, through * clear);
}

// How far a point of the sphere is outside a circle, if the nearest point of the circle is in
// this arc of it. Otherwise it is further than anything can be.
fn arcDistance(opening: Opening, v: vec3f) -> f32 {
  let height = clamp(dot(opening.plane.xyz, v), -1.0, 1.0);
  let side = v - height * opening.plane.xyz;
  if (dot(side, opening.arc.xyz) < opening.arc.w * length(side)) { return 4.0; }
  return acos(height) - acos(opening.plane.w);
}

// The color of the surface at a place in the sky, which is that of the nearest arc around it. Near a cusp two
// surfaces get as close as you like, so this has to be exact.
fn skyColor(v: vec3f) -> vec3f {
  let colors = u32(RULER_SIZE * RULER_SIZE);
  // The first color is for when there are no arcs.
  var best = 0u;
  if (inside.surfaceCount > 1u) {
    var nearest = 5.0;
    let list = i32(inside.arcLists) + 2 * cellOf(v, ARC_GRID);
    for (var k = nearby[list]; k < nearby[list + 1]; k++) {
      let away = arcDistance(openings[nearby[k]], v);
      if (away < nearest) {
        nearest = away;
        best = nearby[k] + 1u;
      }
    }
  }
  return unpack4x8unorm(sky[colors + best]).rgb;
}

// Whether a point of the domain is towards an unfinished opening, given its direction from the middle
// and coth of the distance. Near the edge of the opening, the direction can be a little outside.
fn isUnfinished(v: vec3f, coth: f32) -> bool {
  var nearest = 4.0;
  for (var i = 0u; i < inside.unfinishedCount; i++) {
    if (dot(openings[i].plane.xyz, v) >= coth * openings[i].plane.w) { return false; }
    nearest = min(nearest, arcDistance(openings[i], v));
  }
  if (nearest == 4.0) { return false; }
  // The nearest arc is on the edge of the same opening.
  let list = i32(inside.arcLists) + 2 * cellOf(v, ARC_GRID);
  for (var k = nearby[list]; k < nearby[list + 1]; k++) {
    let i = nearby[k];
    if (dot(openings[i].plane.xyz, v) >= coth * openings[i].plane.w || arcDistance(openings[i], v) < nearest) { return false; }
  }
  return true;
}

// Which cell of a grid on the sides of a cube this direction is in.
fn cellOf(v: vec3f, grid: i32) -> i32 {
  let a = abs(v);
  var side = 0;
  var p = v;
  if (a.y > a.x && a.y >= a.z) {
    side = 2;
    p = v.yzx;
  } else if (a.z > a.x) {
    side = 4;
    p = v.zxy;
  }
  if (p.x < 0.0) { side++; }
  let at = vec2i(clamp((p.yz / abs(p.x) * 0.5 + 0.5) * f32(grid), vec2f(0.0), vec2f(f32(grid) - 1.0)));
  return (side * grid + at.y) * grid + at.x;
}

// How far from the origin planes can be reached, as sinh, from cosh of the distance there. It has room
// for rounding errors.
fn planeReach(reached: f32) -> f32 {
  return sqrt(max(1.001 * reached * reached - 0.999, 0.0));
}

fn wall(facing: f32) -> vec3f {
  return WALL_COLOR * (0.4 + 0.6 * clamp(facing, 0.0, 1.0));
}

struct SignHit {
  // How far along the ray it is.
  at: f32,
  color: vec3f,
  hit: bool,
  // What is left of the light on the wall where the ray ends, behind the signs.
  shadow: f32,
}

// The distance to a rectangle with round corners, given as in SIGN_BOARD.
fn roundRectangle(p: vec2f, shape: vec3f) -> f32 {
  let out = abs(p) - shape.xy + shape.z;
  return length(max(out, vec2f(0.0))) + min(max(out.x, out.y), 0.0) - shape.z;
}

// The distance to a slab with this outline and slightly round edges, from inside the wall up to \`top\`.
fn slab(outline: f32, z: f32, top: f32) -> f32 {
  let out = vec2f(outline, z - top) + 0.01;
  return length(max(out, vec2f(0.0))) + min(max(out.x, out.y), 0.0) - 0.01;
}

fn screwDistance(p: vec3f) -> f32 {
  // The top of a ball, cut off at the board.
  let q = vec3f(abs(p.xy) - SCREW_AT, p.z);
  let rise = SCREW_TOP - BOARD_TOP;
  let radius = (SCREW_RADIUS * SCREW_RADIUS + rise * rise) / (2.0 * rise);
  return max(length(q - vec3f(0.0, 0.0, SCREW_TOP - radius)) - radius, length(q.xy) - SCREW_RADIUS);
}

// How far a point is from a sign, both for a half width of 1 and with the wall at z = 0.
fn signDistance(p: vec3f) -> f32 {
  let panel = roundRectangle(p.xy, SIGN_PANEL);
  let board = slab(max(roundRectangle(p.xy, SIGN_BOARD), -panel), p.z, BOARD_TOP);
  return min(min(board, slab(panel, p.z, PANEL_TOP)), screwDistance(p));
}

// How far the wall comes out in front of the plane that touches it at the sign, given how far to the side
// squared. This is where the sphere is in the Klein model.
fn wallRise(curve: f32, aside: f32) -> f32 {
  let k = 1.0 + curve * curve;
  return (curve - sqrt(max(curve * curve - k * aside, 0.0))) / k;
}

// The first sign that a ray meets between two distances along it. The ray is as in \`look\`, with its points
// at infinity as pairs of complex numbers, and \`reached\` is cosh of the furthest it gets from the middle.
// \`spread\` is its width after a distance s, over sinh(s + ahead).
//
// Points are divided by t, as in the Klein model, so that rays are straight. The sign is small enough for
// distances there to be about right.
fn meetSigns(e0: vec4f, f0: vec4f, begin: f32, stop: f32, spread: f32, ahead: f32, reached: f32) -> SignHit {
  var found = SignHit(stop, vec3f(0.0), false, 1.0);
  for (var i = 0u; i < inside.signCount; i++) {
    if (reached < inside.signs[i].size.y) { continue; }
    let size = inside.signs[i].size.x;
    let curve = inside.signs[i].size.z;
    let e = act(inside.signs[i].toSign, e0);
    let f = act(inside.signs[i].toSign, f0);
    let a = 0.5 * dot(e, e);
    let b = 0.5 * dot(f, f);
    // cosh² of how close it gets to where the sign is.
    if (a * b > 1.0 + 2.0 * size * size) { continue; }
    // Measured from where it is closest, it is at P + u D, where u is tanh of the distance.
    let middle = 0.5 * log(b / a);
    let E = atInfinity(e) * sqrt(b / a);
    let F = atInfinity(f) * sqrt(a / b);
    let P = 0.5 * (E + F);
    let D = 0.5 * (E - F);
    let first = tanh(begin - middle);
    let last = tanh(found.at - middle);

    // The part of it in a box around the sign. This is how far it is outside each side, at P and for each
    // unit of u.
    let rise = wallRise(curve, size * size * dot(SIGN_BOARD.xy, SIGN_BOARD.xy));
    let high = vec3f(size * SIGN_BOARD.xy, size * SCREW_TOP + rise) + 0.01 * size;
    let low = vec3f(-size * SIGN_BOARD.xy, 0.0) - 0.01 * size;
    let high0 = P.xyz - high * P.w;
    let high1 = D.xyz - high * D.w;
    let low0 = low * P.w - P.xyz;
    let low1 = low * D.w - D.xyz;
    let highAt = -high0 / high1;
    let lowAt = -low0 / low1;
    let ins = max(select(vec3f(-2.0), highAt, high1 < vec3f(0.0)), select(vec3f(-2.0), lowAt, low1 < vec3f(0.0)));
    let outs = min(select(vec3f(2.0), highAt, high1 > vec3f(0.0)), select(vec3f(2.0), lowAt, low1 > vec3f(0.0)));
    let enter = max(first, max(ins.x, max(ins.y, ins.z)));
    let leave = min(last, min(outs.x, min(outs.y, outs.z)));

    if (enter < leave) {
      // Go along it by how far the sign is, with the sign flattened out if the wall is curved.
      let X0 = P + enter * D;
      let X1 = P + leave * D;
      let start = X0.xyz / (X0.w * size);
      let along = X1.xyz / (X1.w * size) - start;
      let long = length(along);
      var gone = 0.0;
      var q = start;
      var near = 1.0;
      for (var k = 0; k < 48 && gone < long; k++) {
        q = start + gone / long * along;
        q.z -= wallRise(curve, size * size * dot(q.xy, q.xy)) / size;
        near = signDistance(q);
        if (near < 0.0008) { break; }
        gone += 0.85 * near;
      }
      if (gone < long && near < 0.004) {
        let part = gone / long;
        let u = enter + (leave - enter) * part * X0.w / (X1.w + part * (X0.w - X1.w));
        let away = atanh(u) + middle;
        // How wide a pixel is there.
        let width = spread * sinh(away + ahead) / size;
        // The gradient, over at least a pixel, so that details too small to see don't flicker.
        let h = clamp(0.5 * width, 0.002, 0.03);
        let k = vec2f(h, -h);
        let n = normalize(k.xyy * signDistance(q + k.xyy) + k.yyx * signDistance(q + k.yyx)
          + k.yxy * signDistance(q + k.yxy) + k.xxx * signDistance(q + k.xxx));
        let view = -along / long;
        var color = vec3f(0.0);
        var shine = 0.12;
        let screw = abs(q.xy) - SCREW_AT;
        if (length(screw) < SCREW_RADIUS && q.z > BOARD_TOP) {
          // A cross to turn it with.
          let slot = max(min(abs(screw.x), abs(screw.y)) - 0.007, max(abs(screw.x), abs(screw.y)) - 0.028);
          color = METAL * mix(0.25, 1.0, smoothstep(-0.5 * width, 0.5 * width + 0.001, slot));
          shine = 0.5;
        } else {
          let level = log2(max(0.5 * SIGN_PIXELS * width / max(dot(n, view), 0.3), 1.0));
          let uv = vec2f(0.5, 0.5) + vec2f(0.5, -0.5 / SIGN_HEIGHT) * q.xy;
          color = textureSampleLevel(signPicture, signSampler, uv, level).rgb;
        }
        // Lit from above on the left. It is darker where something close by is in the way.
        let light = normalize(vec3f(-0.35, 0.6, 0.75));
        let open = clamp(signDistance(q + 0.06 * n) / 0.06, 0.0, 1.0);
        let lit = clamp(signDistance(q + 0.02 * n + 0.07 * light) / 0.05, 0.0, 1.0);
        color *= (0.42 + 0.78 * max(dot(n, light), 0.0) * (0.4 + 0.6 * lit)) * (0.6 + 0.4 * open);
        color += shine * pow(max(dot(n, normalize(light + view)), 0.0), 40.0);
        found = SignHit(away, color, true, 1.0);
        continue;
      }
    }
    if (!found.hit) {
      // Its shadow on the wall.
      let X = P + last * D;
      let p = X.xyz / X.w;
      if (abs(p.z - wallRise(curve, dot(p.xy, p.xy))) < 0.1 * size) {
        let away = roundRectangle(p.xy / size - vec2f(0.025, -0.045), SIGN_BOARD);
        found.shadow *= 1.0 - 0.5 * (1.0 - smoothstep(-0.03, 0.07, away));
      }
    }
  }
  return found;
}

struct Ray {
  // The points at infinity as pairs of complex numbers, and what to scale them by to get E and F.
  ahead: vec4f,
  behind: vec4f,
  scale: vec2f,
  E: vec4f,
  F: vec4f,
}

// Moves a ray to this frame of a face, starting from where it meets the face.
fn seenAt(frame: i32, m: mat2x4f, ahead: vec4f, behind: vec4f) -> Ray {
  let a = normalize(act(m, ahead));
  let b = normalize(act(m, behind));
  let E = atInfinity(a);
  let F = atInfinity(b);
  let plane = frames[frame].plane;
  // Being on the face gives the ratio of the scales. Their product is from D being a unit tangent.
  let ratio = sqrt(max(abs(dot(plane, F)), 1e-9) / max(abs(dot(plane, E)), 1e-9));
  let size = 2.0 / max(length(times(a.xy, b.zw) - times(a.zw, b.xy)), 1e-9);
  let scale = size * vec2f(ratio, 1.0 / ratio);
  return Ray(a, b, scale, scale.x * E, scale.y * F);
}

// Close to some cusps, the only walls are two that touch at infinity, so rays cross the same ones many
// times. Going through each once is a parabolic element I + N, and doing that k times is I + k N. This
// finds how many times a ray going through a face can do that before it could meet anything else.
//
// The entries for a cusp are how many entries it has, with which sides of the strip between the walls
// are unfinished, then N, the point at infinity as a null vector V, the average color of the walls with
// the distance to the same wall again, a plane that divides the sides, and then each copy of the domain
// on the way.
//
// It also stops where the ray could be drawn as the sky, as E is outside a wall by less than the first
// of \`narrow\`, or later the second.
//
// Dividing by the product with V makes distances the same as on a plane, and gives 1 / height. Here x is
// the distance past the face and r is e^s, where s is the distance along the ray.
//
// It returns that, and 1 if what comes after it is the sky.
fn skipWalls(cusp: u32, plane: vec4f, E: vec4f, F: vec4f, narrow: vec2f) -> vec2f {
  let end = cusp + u32(neighbors[cusp].x);
  let V = neighbors[cusp + 3u];
  let p = dot(V, E);
  let q = dot(V, F);
  let speed = dot(plane, E);
  let width = neighbors[cusp + 4u].w;
  // Where it is no longer close enough.
  var high = min((1.0 + sqrt(max(1.0 - p * q, 0.0))) / max(p, 1e-9), 1e4);
  // E is outside the wall there by speed (p + q) / (p r² + q).
  let misses = (speed * (p + q) / narrow - q) / max(p, 1e-12);
  let first = select(misses.y, misses.x, misses.x > 1.0);
  var sky = 0.0;
  if (first > 1.0 && first < high * high) {
    high = sqrt(first);
    sky = 1.0;
  }
  if (speed * (high * high - 1.0) < width * (p * high * high + q)) { return vec2f(0.0, sky); }
  let sides = neighbors[cusp].y;
  var low = 1.0;
  var last = high;
  if (sides == 1.0) {
    // The domain is only unfinished on one side, where a r² + b is more than 0.
    let W = neighbors[cusp + 5u];
    let a = dot(W, E) - neighbors[cusp].z * p;
    let b = dot(W, F) - neighbors[cusp].z * q;
    let starts = a + b > 0.0;
    let ends = a * high * high + b > 0.0;
    let between = clamp(sqrt(max(-b / a, 0.0)), 1.0, high);
    if (starts && !ends) { last = between; }
    if (!starts) { low = select(high, between, ends); }
  }
  if (sides > 0.0 && low < last) {
    // Where it could first be too far from the middle of a copy. It first gets closer to the cusp and then
    // further away, so it is found separately for each of those.
    let top = clamp(sqrt(q / max(p, 1e-12)), low, last);
    var out_by = last;
    for (var i = 0; i < 10; i++) {
      var r = sqrt(low * out_by);
      if (i == 0) { r = top; }
      if (i == 1 && low == top) { r = last; }
      let height = 0.5 * (p * r + q / r);
      let x = 0.5 * speed * (r - 1.0 / r) / height;
      var out = false;
      for (var j = cusp + 6u; j < end; j += 2u) {
        // cosh of how far it is from the middle, if it was as far as it could be from it along x.
        let copy = neighbors[j + 1u];
        let away = x - copy.x;
        let far = 0.5 * (dot(neighbors[j], E) * r + dot(neighbors[j], F) / r) + height * copy.z * (copy.y - away * away);
        // It is at least half the ratio of their heights, which rules out going so far towards the cusp that
        // rounding errors spoil the sum above.
        out = out || far > inside.reach || height * inside.reach < copy.z;
      }
      if (out) { out_by = r; } else { low = r; }
      if (low >= out_by) { break; }
    }
    if (low < last || out_by < last) {
      high = min(low, out_by);
      sky = 0.0;
    }
  }
  // The last time isn't skipped, as the edges of the walls can start to show there.
  return vec2f(max(floor(speed * (high * high - 1.0) / (p * high * high + q) / width) - 1.0, 0.0), sky);
}

// The color of something solid, where it faces the camera this much.
fn shade(color: vec3f, facing: f32) -> vec3f {
  return color * (0.35 + 0.65 * facing) + 0.25 * pow(facing, 24.0);
}

// The color of the lines that aren't lit, such as those around the sky.
fn edgeColor() -> vec3f {
  return mix(inside.foreground, vec3f(0.5), 0.6);
}

// The color of the line along an edge of a face. It is lit from the camera, so it is brighter where the ray
// meets the face more directly.
fn edgeLight(direct: f32) -> vec3f {
  return shade(0.6 * inside.foreground + 0.2, min(direct, 1.0));
}

fn look(offset: vec2f) -> vec3f {
  // Rays end with a break instead of returning, as that is faster.
  // The ray in the current frame, which starts as the camera's. It looks along -z.
  var frame = 0;
  let d = normalize(vec3f(offset, -1.0));
  var E = vec4f(d, 1.0);
  var F = vec4f(-d, 1.0);
  // The same two points as pairs of complex numbers, and what to scale them by.
  var ahead = vec4f(d.x, -d.y, 1.0 - d.z, 0.0);
  var behind = vec4f(1.0 - d.z, 0.0, -d.x, -d.y);
  var scale = vec2f(1.0 / (1.0 - d.z));
  // The width of the ray at distance 1.
  let sample = inside.pixel / f32(SAMPLES);
  var travelled = 0.0;
  var color = vec3f(0.0);
  // How much light gets through what is in front.
  var through = 1.0;
  // The bands around the sky that the ray passed, with how much of the pixel they are. They are as far away as
  // the sky, so they are behind anything solid that the ray gets to later, and aren't dimmed by the faces on
  // the way there.
  var bands = vec4f(0.0);
  let count = i32(inside.planeCount);
  // How many faces to draw the bands around the sky on. With many faces, the rest barely show.
  let rims = select(select(MAX_CROSSINGS, 3, MANY_FACES), 1, UNFINISHED);
  let faint = select(select(FAINT, FAINT_MANY, MANY_FACES), FAINT_UNFINISHED, UNFINISHED);

  // If it ends at a wall, how long the last piece of it is, how directly it meets the wall, and how much
  // of an outline is there.
  var wallAt = -1.0;
  var wallAway = 0.0;
  var wallLine = 0.0;
  var wallEdge = vec3f(0.0);
  // Whether it only just missed the sky.
  var grazed = false;
  // Whether it is going down a cusp to the sky.
  var toSky = false;

  for (var n = 0; n < MAX_CROSSINGS; n++) {
    let row = frame * count;
    // Where it leaves, which is at infinity if this is 0.
    var w = 0.0;
    var hit = -1;
    var past = 0.0;
    // How far from the frame it gets by there, which is furthest at one of its ends.
    var limit = 1e9;
    let list = frame * HEADER + 2 * cellOf(E.xyz, GRID);
    // It is faster to read these once.
    let exitsEnd = nearby[list + 1];
    for (var k = nearby[list]; k < exitsEnd; k++) {
      let i = i32(nearby[k]);
      let plane = exits[row + i];
      if (-plane.w > limit) { break; }
      let e = dot(plane, E);
      let f = dot(plane, F);
      past = max(past, 0.5 * (e + f));
      if (e > 0.0 && 2.0 * e > w * (e - f) && e > f) {
        w = min(2.0 * e / (e - f), 1.0);
        hit = i;
        let end = ((1.0 - 0.5 * w) * E.w + 0.5 * w * F.w) * inverseSqrt(w * (2.0 - w));
        limit = planeReach(max(0.5 * (E.w + F.w), end));
      }
    }

    // If the domain is unfinished, going through a face can lead out of it, or past a wall.
    if (UNFINISHED && n > 0 && past > 1e-3 * (E.w + F.w)) {
      color += through * mix(inside.background, wall(0.5), clearness(travelled, through, faint));
      through = 0.0;
      break;
    }

    // The ray in the domain, measured from where it is nearest to the middle. There P is (P0 + D0),
    // and it is in this piece of the ray between these distances along it.
    let toDomain = frames[frame].toDomain;
    var e0 = act(toDomain, ahead);
    var f0 = act(toDomain, behind);
    var E0 = scale.x * atInfinity(e0);
    var F0 = scale.y * atInfinity(f0);
    let begin = 0.5 * log(E0.w / F0.w);
    var end = 1e3;
    if (hit >= 0) { end = begin + 0.5 * log((2.0 - w) / w); }
    // cosh of how far it is from the middle there.
    let nearest = sqrt(E0.w * F0.w);
    let sky = E0;
    E0 *= nearest / E0.w;
    F0 *= nearest / F0.w;
    e0 = normalize(e0) * sqrt(2.0 * nearest);
    f0 = normalize(f0) * sqrt(2.0 * nearest);
    let P0 = 0.5 * (E0 + F0);
    let D0 = 0.5 * (E0 - F0);

    // The width of the ray on the sphere at infinity, and what to scale the outlines there by, as they
    // would look very thick from far out.
    let spot = sample * exp(travelled) / sky.w;
    let gap = max(sample, OUTLINE_GAP) * exp(travelled) / sky.w;
    let thin = min(1.0, 2.5 * exp(travelled) / sky.w);
    let widest = WIDEST_BAND * exp(travelled) / sky.w;
    // How much of the band around the sky is just past the face.
    var rim = 0.0;
    var rimLine = 0.0;
    var rimAway = 0.0;
    var missed = false;
    if (hit >= 0) {
      let out = dot(exits[row + hit], E) / sky.w;
      grazed = MANY_FACES && !UNFINISHED && out < GRAZES * thin;
      // If it misses the sky by less than half its width, it is drawn as the sky. Otherwise it would go
      // very far to get past the face, and be a speck of fog. This isn't for where the ray is so wide that
      // whole faces are that close to the sky.
      // Where the outlines blend together it goes by the same width as they do, so that sharper pictures
      // don't have more fog.
      let misses = gap < 0.05 && out < 0.5 * gap;
      var wide = 0.0;
      if (n < rims && out < widest + spot) {
        wide = clamp(SKY_BAND * skyLength(normalize(sky.xyz)), 1e-9, widest);
        rimLine = covered(out, SKY_LINE * wide, spot);
        rim = covered(out, wide, spot);
      }
      if (misses || rim > 0.0) {
        // It is only beside the sky if it is further inside every other face than it is outside this one.
        var second = -1e9;
        for (var k = nearby[list]; k < nearby[list + 1]; k++) {
          if (i32(nearby[k]) != hit) { second = max(second, dot(exits[row + i32(nearby[k])], E)); }
        }
        // The band also needs the ones that the ray doesn't go near.
        if (rim > 0.0 && second < 0.0) {
          for (var i = 0; i < count; i++) {
            if (i != hit) { second = max(second, dot(exits[row + i], E)); }
          }
        }
        second /= sky.w;
        // This half of it fades out where the sky is too narrow to see.
        rim *= smoothstep(0.5, 3.0, -second / max(gap, wide));
        let detail = smoothstep(0.5, 3.0, -(second + out) / gap);
        rimAway = skyAway(travelled, max(-(second + out), 1e-9), detail, sky.w);
        if (misses && second + out < 0.0 && out < 0.5 * mix(gap, spot, detail)) {
          hit = -1;
          end = 1e3;
          rim = 0.0;
          missed = true;
        }
      }
    }

    // Whether it is unfinished where the ray gets as far as the domain goes, or where it ends. The
    // GPU is a lot slower if this is worked out in more than one place in the code.
    var far = false;
    var unfinished = false;
    if (UNFINISHED) {
      // Deep in a cusp, it can start off further than that on the finished side. Then it depends on which
      // side it goes to, as where it starts can be too close to both.
      let limit = acosh(max(inside.reach / nearest, 1.0));
      let beyond = nearest >= inside.reach || begin > limit;
      let at = select(limit, begin, beyond);
      let passes = at < end;
      var v = sky.xyz;
      var coth = select(1.0, 1.02, hit >= 0 || missed);
      if (passes && (hit >= 0 || !beyond)) {
        let to = select(at, end, beyond);
        v = E0.xyz * exp(to) + F0.xyz * exp(-to);
        // It is known to be in the domain, which is too narrow in a cusp to check it again like this.
        coth = 1e3;
      }
      if (passes || hit < 0 || rim > 0.0) {
        // A ray that is on the finished side of a cusp there can still go across to the other side without
        // leaving the domain, so then it is checked again where it ends.
        for (var k = 0; k < 2; k++) {
          unfinished = isUnfinished(normalize(v), coth);
          if (unfinished || !passes || beyond || hit >= 0) {
            far = unfinished && passes && k == 0;
            break;
          }
          v = sky.xyz;
          coth = 1e3;
        }
        if (far) { end = at; }
      }
      if (unfinished) { rim = 0.0; }
    }

    // The loops, the axes and the vertex, which are solid.
    var solid = vec3f(0.0);
    var facing = -1.0;
    // Distances along this piece of the ray as tanh.
    let start = tanh(begin);
    var u = tanh(min(end, 40.0));
    // How far from the frame it could meet one of those.
    let furthestPiece = select(1e9, DISTANCE_STEPS * asinh(limit) + 1.0, hit >= 0);
    let piecesEnd = nearby[list + 2 * CELLS + 1];
    for (var k = nearby[list + 2 * CELLS]; k < piecesEnd; k++) {
      // The number of the piece, and above that, how far from the frame it is.
      let entry = nearby[k];
      let i = entry & 0xffffu;
      let away = f32(entry >> 16u);
      // The rest are even further.
      if (away > furthestPiece) { break; }
      let ends = pieces[i].ends;
      let color = pieces[i].color;
      let radius = color.w;
      let to = pieces[i].ahead;
      let back = pieces[i].behind;
      // Minus the products of the ends of the ray with each end of the line. For z = exp 2s, at a distance s
      // along the ray, cosh² of how far it is from the line is (p z + q + r / z) / 4. These are all
      // positive, so this is still exact enough when the camera is far from the middle and close to the line.
      let e = vec2f(apart(e0, to), apart(e0, back));
      let f = vec2f(apart(f0, to), apart(f0, back));
      let r = f.x * f.y;
      let half = 2.0 * cosh(radius) * cosh(radius) - 0.5 * (e.x * f.y + e.y * f.x);
      let square = half * half - e.x * e.y * r;
      if (square <= 0.0 || half <= 0.0) { continue; }
      let root = sqrt(square);
      let z = r / (half + root);
      let at = (z - 1.0) / (z + 1.0);
      if (at <= start || at >= u) { continue; }
      let c = z * e + f;
      let along = (c.y - c.x) / (c.y + c.x);
      if (along < ends.x || along > ends.y) { continue; }
      u = at;
      solid = color.rgb;
      // How directly the ray meets the tube.
      facing = root / sinh(2.0 * radius);
    }
    let ball = cosh(VERTEX_RADIUS) * cosh(VERTEX_RADIUS);
    let a = -dot(P0, inside.vertex);
    let b = -dot(D0, inside.vertex);
    let square = a * a * b * b - (b * b + ball) * (a * a - ball);
    if (square > 0.0) {
      let at = (-a * b - sqrt(square)) / (b * b + ball);
      if (at > start && at < u) {
        u = at;
        solid = mix(inside.foreground, vec3f(0.5), 0.5);
        facing = -(b + at * a) / sqrt(1.0 - at * at) / sinh(VERTEX_RADIUS);
      }
    }
    if (facing >= 0.0) {
      travelled += atanh(u) - begin;
      color += through * mix(inside.background, shade(solid, min(facing, 1.0)), clearness(travelled, through, faint));
      through = 0.0;
      bands = vec4f(0.0);
      break;
    }

    if (far) {
      let away = sinh(end) * nearest / sqrt(inside.reach * inside.reach - 1.0);
      wallAt = end - begin;
      wallAway = away;
      break;
    }

    if (hit < 0) {
      // Out to infinity. The parts of the sphere there have bands in the colors of the faces around them, and
      // so do all the copies of them, which gather at the limit set. The dark line there is thin, so that it
      // doesn't look like an edge.
      let v = normalize(sky.xyz);
      if (unfinished) {
        color += through * mix(inside.background, wall(1.0), clearness(travelled, through, faint));
        through = 0.0;
        break;
      }
      var edge = -1e9;
      var second = -1e9;
      var closestFace = 0;
      var secondFace = 0;
      for (var i = 0; i < count; i++) {
        let out = dot(exits[row + i], E);
        if (out > edge) {
          second = edge;
          secondFace = closestFace;
          edge = out;
          closestFace = i;
        } else if (out > second) {
          second = out;
          secondFace = i;
        }
      }
      edge /= sky.w;
      second /= sky.w;
      // Where the faces are too close together to see it, as in a cusp, the colors blend into an even one,
      // which is the average between the faces.
      let across = max(-(edge + second), 1e-9);
      let detail = smoothstep(0.5, 3.0, across / gap);
      let wide = clamp(SKY_BAND * skyLength(v), 1e-9, widest);
      let band = mix(min(2.0 * wide / across, 1.0), covered(edge, wide, spot), detail);
      let line = mix(min(2.0 * SKY_LINE * wide / across, 1.0), covered(edge, SKY_LINE * wide, spot), detail);
      var paint = skyColor(v);
      let face = i32(steps[row + closestFace].face);
      let other = i32(steps[row + secondFace].face);
      if (face >= 0) {
        var color = frames[face].color.rgb;
        if (other >= 0) { color = mix(color, frames[other].color.rgb, 0.5 - 0.5 * detail); }
        paint = mix(paint, color, band);
      }
      paint = mix(paint, edgeColor(), line);
      let away = skyAway(travelled, across, detail, sky.w);
      color += through * mix(inside.background, paint, clearness(away, through, faint));
      through = 0.0;
      break;
    }

    if (rim > 0.0) {
      let face = i32(steps[row + hit].face);
      if (face >= 0) {
        let paint = mix(frames[face].color.rgb, edgeColor(), rimLine);
        let seen = color + through * mix(inside.background, paint, clearness(rimAway, through, faint));
        bands += (1.0 - bands.w) * rim * vec4f(seen, 1.0);
      }
    }

    let passed = end - begin;
    travelled += passed;
    var clear = clearness(travelled, through, faint);
    // The width of the ray, for each unit of distance across it.
    var thickness = sample * sinh(travelled);

    var next = i32(steps[row + hit].face);
    if (next < 0 && !UNFINISHED) {
      // The face it is paired with hasn't been found, but the group doesn't look geometrically infinite, so
      // this isn't a wall. It is only fog, as what is behind it isn't known.
      color += through * inside.background;
      through = 0.0;
      break;
    }
    if (next < 0) {
      let plane = exits[row + hit];
      let size = inverseSqrt(w * (2.0 - w));
      let X = size * ((1.0 - 0.5 * w) * E + 0.5 * w * F);
      let V = size * ((1.0 - 0.5 * w) * E - 0.5 * w * F);
      var edge = -1e9;
      for (var i = 0; i < count; i++) {
        if (i == hit) { continue; }
        // These are dot products of planes, so they need the sign of the last entry.
        let other = exits[row + i];
        let cosine = lorentz(plane, other);
        let sine = 1.0 - cosine * cosine;
        if (sine > 1e-6) { edge = max(edge, dot(other, X) * inverseSqrt(sine)); }
      }
      let away = dot(plane, V);
      let core = covered(asinh(max(-edge, 0.0)), EDGE, thickness / clamp(away, 0.15, 1.0));
      travelled -= passed;
      wallAt = passed;
      wallAway = away;
      wallLine = core;
      wallEdge = edgeLight(away);
      break;
    }

    // On in the frame of the face.
    var ray = seenAt(next, steps[row + hit].toFace, ahead, behind);
    let between = vec4u(frames[next].neighbors);
    var skipped = 0.0;
    // It has to be close enough to a cusp.
    var cusp = between.z;
    while (cusp < between.w && dot(neighbors[cusp + 3u], ray.E + ray.F) >= 2.0) { cusp += u32(neighbors[cusp].x); }
    if (cusp < between.w) {
      let skip = skipWalls(cusp, frames[next].plane, ray.E, ray.F, 0.5 * exp(travelled) * vec2f(max(sample, OUTLINE_GAP), sample));
      let times = skip.x;
      toSky = skip.y > 0.0;
      if (times > 0.0) {
        let m = mat2x4f(neighbors[cusp + 1u], neighbors[cusp + 2u]) * times + mat2x4f(1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0);
        let size = act(m, ray.ahead);
        let before = ray.scale.x;
        ray = seenAt(next, m, ray.ahead, ray.behind);
        skipped = log(max(ray.scale.x / (before * dot(size, size)), 1.0));
      }
    }
    // The face can have another frame closer to there, which can't be more than twice as far from this
    // one as the ray is.
    var least = 0.5 * (ray.E.w + ray.F.w);
    let furthest = 2.0 * least * least - 1.0;
    var closer = 0u;
    for (var j = between.y; j < between.z && -neighbors[j].w < furthest; j += 4u) {
      let away = -0.5 * dot(neighbors[j], ray.E + ray.F);
      if (away < least) {
        least = away;
        closer = j;
      }
    }
    if (closer > 0u) {
      next = i32(neighbors[closer + 3u].x);
      ray = seenAt(next, mat2x4f(neighbors[closer + 1u], neighbors[closer + 2u]), ray.ahead, ray.behind);
    }
    ahead = ray.ahead;
    behind = ray.behind;
    scale = ray.scale;
    E = ray.E;
    F = ray.F;
    if (skipped > 0.0) {
      let tint = 1.0 - exp(-TINT * skipped);
      color += through * tint * mix(inside.background, neighbors[cusp + 4u].rgb, clearness(travelled + 0.5 * skipped, through, faint));
      through *= 1.0 - tint;
      travelled += skipped;
      clear = clearness(travelled, through, faint);
      thickness = sample * sinh(travelled);
    }
    let plane = frames[next].plane;
    let X = 0.5 * (E + F);
    let V = 0.5 * (E - F);
    let paired = frames[next].color;

    // How far outside the nearest edge of the face it is, as sinh of the distance.
    var edge = -1e9;
    // The frame can have changed since.
    let near = vec2u(frames[next].neighbors.xy);
    for (var j = near.x; j < near.y; j++) {
      let other = neighbors[j];
      let cosine = lorentz(plane, other);
      let sine = 1.0 - cosine * cosine;
      if (sine > 1e-6) { edge = max(edge, dot(other, X) * inverseSqrt(sine)); }
    }
    edge = asinh(max(-edge, 0.0));
    let direct = abs(dot(plane, V));
    let width = thickness / clamp(direct, 0.15, 1.0);
    let core = covered(edge, EDGE, width);
    let band = covered(edge, BAND, width);
    var paint = mix(paired.rgb, edgeLight(direct), core);
    var alpha = max(core, 0.6 * band);
    if (paired.w > 0.0) {
      let turn = frames[next].turn;
      let Y = 0.5 * (scale.x * atInfinity(act(turn, ahead)) + scale.y * atInfinity(act(turn, behind)));
      let away = sqrt(max(-lorentz(X, Y) - 1.0, 0.0) / (2.0 * paired.w));
      let axis = covered(away, AXIS_RADIUS, width);
      paint = mix(paint, AXIS_COLOR, axis);
      alpha = max(alpha, axis);
    }
    if (n > 0) { alpha *= 1.0 - exp(-DENSITY * passed); }
    alpha = max(alpha, 1.0 - exp(-TINT * passed));
    color += through * alpha * mix(inside.background, paint, clear);
    through *= 1.0 - alpha;
    // What is left has almost faded out a bit before then, so it can already stop. But the sky down a
    // cusp isn't drawn as being as far away as it is, so rays that get to it have to go on for longer.
    // It is the same for those that only just missed the sky, as they get to the sky past it.
    let nearer = max(travelled - log(E.w) - select(0.0, 1.0, grazed), 0.0);
    let seen = select(travelled, min(travelled, nearer), toSky || grazed);
    let early = select(1.35, 1.0, grazed || between.z < between.w);
    if (through * fog(seen) < early * faint) { break; }

    frame = i32(frames[next].next);
    if (frame == next) {
      // It is glued to itself, so its frame does change.
      let turn = frames[next].turn;
      ahead = act(turn, ahead);
      behind = act(turn, behind);
      E = scale.x * atInfinity(ahead);
      F = scale.y * atInfinity(behind);
    }
  }
  if (wallAt >= 0.0) {
    var paint = wall(wallAway);
    // Signs are only looked for here, as that is a lot faster than for each piece of the ray. It misses
    // the parts of them that are in front of something other than the wall, but they are nearly flat
    // against it.
    if (inside.signCount > 0u) {
      // The same as above.
      let toDomain = frames[frame].toDomain;
      let e0 = act(toDomain, ahead);
      let f0 = act(toDomain, behind);
      let e = scale.x * dot(e0, e0);
      let f = scale.y * dot(f0, f0);
      let nearest = 0.5 * sqrt(e * f);
      let begin = 0.5 * log(e / f);
      let end = begin + wallAt;
      let reached = 1.001 * nearest * cosh(min(max(abs(begin), abs(end)), 40.0));
      let size = sqrt(2.0 * nearest);
      let sign = meetSigns(normalize(e0) * size, normalize(f0) * size, begin, min(end, 40.0), sample, travelled - begin, reached);
      if (sign.hit) {
        return color + through * mix(inside.background, sign.color, clearness(travelled + sign.at - begin, through, faint));
      }
      paint *= sign.shadow;
    }
    paint = mix(paint, wallEdge, wallLine);
    return color + through * mix(inside.background, paint, clearness(travelled + wallAt, through, faint));
  }
  return (1.0 - bands.w) * (color + through * inside.background) + bands.rgb;
}

@fragment
fn fragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  var sum = vec3f(0.0);
  let n = f32(SAMPLES);
  for (var i = 0u; i < SAMPLES; i++) {
    for (var j = 0u; j < SAMPLES; j++) {
      let place = floor(position.xy) + (vec2f(f32(i), f32(j)) + 0.5) / n;
      let offset = (place - 0.5 * inside.viewport) * inside.pixel;
      sum += look(vec2f(offset.x, -offset.y));
    }
  }
  return vec4f(sum / (n * n), 1.0);
}
`,Lr=.8,Dr=20+12*hh,ph=32,vh=16,mh=30,Oi=.08,gh=[[.45,.68,.95],[.98,.72,.42],[.5,.82,.55],[.8,.6,.92],[.95,.6,.66],[.85,.82,.45]],yh=.9,wh=90,bh=120,On=12.5,xh=15,Or=1.15,_h=12,Sh=150,Eh=240,Nr={KeyW:[0,0,1],ArrowUp:[0,0,1],KeyS:[0,0,-1],ArrowDown:[0,0,-1],KeyD:[1,0,0],ArrowRight:[1,0,0],KeyA:[-1,0,0],ArrowLeft:[-1,0,0],KeyE:[0,1,0],KeyQ:[0,-1,0]};function Ni(t,e){let[n,i]=[void 0,1e-9];for(const s of t){const r=H(s.normal,e);r>i&&([n,i]=[s,r])}return n}class it{enabled=!1;#e;#t;#n;#o;#s;#a=new Map;#r;#i;#h;#l;#f;#p=!1;#w;#v=[];#u;#S=0;#d=[];#T;#E=[];#b=0;#I=!1;#_=new Float32Array;#C=new Float32Array;#G;#oe;#Y=0;#V;#ae=[0,0,0,1];#ee=0;#c=it.#j([0,0,0]);#te;#H;#m=new Map;#X=new Set;#A=[0,0,0];#g=!0;#y=0;#L=0;#R=1;#D=1;#W=1;#O=On;#K=1/0;#Z=0;#Q=new AbortController;constructor(e,n,i,s,r,a){this.#t=a,this.#T=new fh(r),this.#e=e,this.#n=n,this.#o=i;const o=e.createShaderModule({code:dh});this.#s=e.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},...[1,2,3,6,7,8,9,10].map(h=>({binding:h,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}})),{binding:11,visibility:GPUShaderStage.FRAGMENT,texture:{}},{binding:12,visibility:GPUShaderStage.FRAGMENT,sampler:{}}]});const l=e.createPipelineLayout({bindGroupLayouts:[this.#s]});this.#r=(h,u,d)=>({layout:l,vertex:{module:o,entryPoint:"vertex"},fragment:{module:o,entryPoint:"fragment",targets:[{format:s}],constants:{SAMPLES:h,UNFINISHED:+u,MANY_FACES:+d}}}),this.#i=e.createRenderPipeline({layout:"auto",vertex:{module:o,entryPoint:"vertex"},fragment:{module:o,entryPoint:"show",targets:[{format:s}]}}),this.#h=e.createSampler({minFilter:"linear",magFilter:"linear"}),this.#oe=e.createSampler({minFilter:"linear",magFilter:"linear",mipmapFilter:"linear"}),this.#G=uh(e),this.#w=e.createBuffer({size:4*Dr,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});const c={signal:this.#Q.signal};n.addEventListener("pointerdown",this.#$,c),n.addEventListener("pointermove",this.#_e,c),n.addEventListener("pointerup",this.#q,c),n.addEventListener("pointercancel",this.#q,c),n.addEventListener("wheel",this.#ce,{...c,passive:!1}),window.addEventListener("keydown",this.#ue,c),window.addEventListener("keyup",h=>this.#X.delete(h.code),c),window.addEventListener("blur",()=>this.#X.clear(),c)}get pose(){return this.#c}set pose(e){this.#c=e,this.#A=[0,0,0],this.#M()}get view(){const[e,n,i,s]=Nt(this.#c,3),r=Math.hypot(e,n,i),a=[e,n,i].map(S=>r>0?S*Math.acosh(Math.max(s,1))/r:0),o=We(it.#j($(a,-1)),this.#c),[l,c,h]=[o[0],o[5],o[10]],u=[1+l+c+h,1+l-c-h,1-l+c-h,1-l-c+h],d=u.indexOf(Math.max(...u)),[p,g,y]=[o[6]-o[9],o[8]-o[2],o[1]-o[4]],[v,m,_]=[o[6]+o[9],o[8]+o[2],o[1]+o[4]],b=[[u[0],p,g,y],[p,u[1],_,m],[g,_,u[2],v],[y,m,v,u[3]]][d];return[...a,...$(b,1/Math.hypot(...b))]}set view(e){const n=Math.hypot(...e.slice(3)),[i,s,r,a]=$(e.slice(3),1/n),o=[1-2*(r*r+a*a),2*(s*r+i*a),2*(s*a-i*r),0,2*(s*r-i*a),1-2*(s*s+a*a),2*(r*a+i*s),0,2*(s*a+i*r),2*(r*a-i*s),1-2*(s*s+r*r),0,0,0,0,1];this.#H=We(it.#j(e.slice(0,3)),o)}get speed(){return{scale:this.#W,time:this.#O}}invalidate(){this.#g=!0}setQuality(e){this.#t=e,this.#W=1,this.#O=On,this.#K=1/0,this.#Z=0}reset(){const[e,n,i]=this.#d[0]?$(this.#d[0].normal,-1):[0,0,1],s=$([e,n,i,0],1/Math.hypot(e,n,i)),r=(c,h)=>[c[1]*h[2]-c[2]*h[1],c[2]*h[0]-c[0]*h[2],c[0]*h[1]-c[1]*h[0],0],a=r(Math.abs(s[2])<.9?[0,0,1,0]:[0,1,0,0],s),o=$(a,1/Math.hypot(...a)),l=[...o,...r(s,o),...s,0,0,0,1];this.#c=We(l,it.#j([.18,.24,.8])),this.#A=[0,0,0],this.#M(),this.#P()||(this.#c=l)}setDomain(e,n,i){this.#u=void 0,this.#g=!0;const s=e?.inside;if(!s)return;const r=zn(e.base);this.#d=ha(e);const a=new Float64Array(s.walls);this.#E=Array.from({length:a.length/4},(z,T)=>[...a.subarray(4*T,4*T+4)]),this.#_=new Float32Array(e.openings),this.#Y=e.unfinished,this.#C=new Float32Array(s.signs);const[o,l,c,h,u,d]=new Float64Array(s.other);this.#ae=[o,l,c,h],this.#b=u,this.#ee=d,this.#I=this.#t.plain||u>0||this.#d.length>mh,this.#T.load(s.scene),this.#V&&n===this.#te&&(this.#c=We(Kn(Xt(ye(Qe(r),this.#V))),this.#c)),this.#V=r,n===this.#te&&this.#M(),(n!==this.#te||!this.#P())&&this.reset(),this.#te=n,this.#H&&(this.pose=this.#H,this.#H=void 0,this.#P()||this.reset());const p=new Float32Array(s.pieces.slice(0));for(let z=8;z<p.length;z+=vh)p[z]>=0&&!i.shown[p[z]]&&(p[z+4]=2),p.set(p[z]<0?Wf:i.generators[2*p[z]]??[.5,.5,.5],z);const g=gh.map(z=>{const[T,C,L]=z.map((V,j)=>Math.round(255*(.85*V+.15*i.background[j])));return T|C<<8|L<<16}),y=[...new Uint32Array(s.sky)];this.#S=new Set(y).size;const v=new Uint32Array([...new Uint32Array(s.ruler),g[0],...y.map(z=>g[z%g.length])]);for(const z of this.#v)z.destroy();this.#v=[s.frames,p,this.#_,s.neighbors,s.exits,s.steps,s.nearby,v].map(z=>{const T=this.#e.createBuffer({size:Math.max(z.byteLength,4*ph),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});return this.#e.queue.writeBuffer(T,0,z),T});const[m,_,b,S,E,I,k,x]=this.#v,R={0:this.#w,1:m,2:_,3:x,6:b,7:S,8:E,9:I,10:k};this.#u=this.#e.createBindGroup({layout:this.#s,entries:[...Object.entries(R).map(([z,T])=>({binding:+z,resource:{buffer:T}})),{binding:11,resource:this.#G.createView()},{binding:12,resource:this.#oe}]})}frame(e,n,i){if(this.#F(n)&&(this.#g=!0),this.#g){if(this.#u&&!this.#x(1))return;this.#g=!1,this.#y=e;const s=this.#W;return this.#L=0,this.#D=s<1?1:this.#t.samples,s===1&&this.#D===1&&(this.#L=this.#R),{encoder:this.#J(i,s,1),ondone:r=>this.#we(r,s)}}if(!(!this.#u||e-this.#y<=bh)){if(this.#L===this.#R&&this.#D<this.#t.samples&&(this.#L=0,this.#D=this.#t.samples),this.#L===0){const s=this.#O*this.#D**2/this.#W**2;this.#R=Math.min(Eh,this.#n.height,Math.ceil(s/On))}if(!(this.#L>=this.#R||!this.#x(this.#D)))return{encoder:this.#J(i,1,this.#D,this.#L++)}}}#we(e,n){if(n!==this.#W)return;this.#O=.7*this.#O+.3*e,this.#Z++;let i=n;this.#O>xh?(this.#K=n,i=Math.max(this.#t.minScale,n*Math.sqrt(On/this.#O)),this.#O*=(i/n)**2):this.#Z>=(n*Or<this.#K?_h:Sh)&&(i=Math.min(1,n*Or)),i!==n&&(this.#W=i,this.#Z=0)}dispose(){this.#Q.abort()}#le(e){const{width:n,height:i}=this.#n;if(e?.texture.width===n&&e.texture.height===i)return e;e?.texture.destroy();const s=this.#e.createTexture({size:[n,i],format:navigator.gpu.getPreferredCanvasFormat(),usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),r=this.#e.createBindGroup({layout:this.#i.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.#w}},{binding:4,resource:s.createView()},{binding:5,resource:this.#h}]});return{texture:s,bindings:r}}#x(e){const n=this.#b>0,i=`${e} ${n} ${this.#I}`;if(!this.#a.has(i)){this.#a.set(i,void 0);const s=this.#r(e,n,this.#I);this.#e.createRenderPipelineAsync(s).catch(()=>this.#e.createRenderPipeline(s)).then(r=>this.#a.set(i,r))}return this.#a.get(i)}#J(e,n,i,s){const r=this.#e.createCommandEncoder(),[a,o,l]=e.background,c=(k,x="clear")=>r.beginRenderPass({colorAttachments:[{view:k.createView(),clearValue:{r:a,g:o,b:l,a:1},loadOp:x,storeOp:"store"}]});if(!this.#u)return c(this.#o.getCurrentTexture()).end(),r;const h=n<1?this.#l=this.#le(this.#l):this.#f=this.#le(this.#f),[u,d]=[this.#n.width,this.#n.height].map(k=>Math.ceil(k*n)),p=new Float32Array(Dr),g=new Uint32Array(p.buffer);p.set([...e.background,2*Lr/d,...e.foreground],0),g[7]=this.#d.length+this.#E.length,p.set([u,d],8),g[10]=this.#S,p.set(Hf(this.#ae),12),g[16]=this.#Y,p[17]=this.#b&&Math.cosh(this.#b),g[18]=this.#ee,g[19]=this.#C.length/12,p.set(this.#C,20);const y=this.#T.move(this.#c),[v,,,,m,_,b]=this.#v,{queue:S}=this.#e;S.writeBuffer(v,0,y.frame),S.writeBuffer(m,0,y.exits),S.writeBuffer(_,0,y.steps),S.writeBuffer(b,0,y.ranges),S.writeBuffer(b,4*y.start,y.lists),S.writeBuffer(this.#w,0,p);const E=c(h.texture,s===void 0?"clear":"load");if(E.setViewport(0,0,u,d,0,1),s!==void 0){const[k,x]=[s,s+1].map(R=>Math.round(d*R/this.#R));E.setScissorRect(0,k,u,x-k)}if(E.setPipeline(this.#x(i)),E.setBindGroup(0,this.#u),E.draw(3),E.end(),s===void 0?this.#p=n===1:s===this.#R-1&&(this.#p=!0),s!==void 0&&!this.#p)return r;const I=c(this.#o.getCurrentTexture());return I.setPipeline(this.#i),I.setBindGroup(0,h.bindings),I.draw(3),I.end(),r}#M(){for(let o=0;o<500;o++){const l=Ni(this.#d,Nt(this.#c,3));if(!l)break;this.#c=We(l.pairing,this.#c)}const[e,n,i,s]=[0,1,2,3].map(o=>Nt(this.#c,o)),r=$(s,1/Math.sqrt(-H(s,s))),a=[];for(const o of[e,n,i]){let l=Ne(o,r,H(o,r));for(const c of a)l=Ne(l,c,-H(l,c));a.push($(l,1/Math.sqrt(H(l,l))))}this.#c=[...a.flat(),...r],this.#g=!0}static#j(e){const n=Math.hypot(...e);if(n===0)return[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];const[i,s]=[Math.sinh(n),Math.cosh(n)],r=e.map(o=>o/n);return[...[0,1,2].flatMap(o=>[...[0,1,2].map(l=>(l===o?1:0)+(s-1)*r[l]*r[o]),i*r[o]]),...r.map(o=>o*i),s]}#N(e){const n=this.#c;this.#c=We(this.#c,it.#j(e)),this.#M(),this.#P()||(this.#c=n)}#P(){if(!this.#b)return!0;for(let e=0;e<8;e++){const n=Nt(this.#c,3),i=(h,u)=>{const d=[0,1,2].map(p=>h(Nt(this.#c,p)));this.#c=We(this.#c,it.#j($(d,u/Math.hypot(...d)))),this.#M()},s=h=>Math.asinh(H(h,n))+Oi,r=this.#E.find(h=>H(h,n)>0);if(r){i(h=>H(r,h),-s(r));continue}const a=h=>Oi-Math.acosh(Math.max(-H(h,n),1)),o=this.#E.flatMap(h=>s(h)>1e-6?this.#be(h,n)??[]:[]).find(h=>a(h)>1e-6),l=Math.acosh(Math.max(n[3],1)),c=l+Oi-this.#b;if(o)i(h=>H(o,h),-a(o));else if(c>1e-6&&this.#k(n)&&(l>this.#b||!this.#xe(n)))i(h=>h[3],-c);else return!0}return!1}#be(e,n){const i=c=>$(c,1/Math.sqrt(-H(c,c))),s=i(Ne(n,e,-H(n,e))),r=Ni(this.#d,s);if(!r)return[s];const a=H(e,r.normal);if(1-a*a<1e-9)return;const o=$(Ne(r.normal,e,-a),1/Math.sqrt(1-a*a)),l=i(Ne(s,o,-H(s,o)));return this.#d.some(c=>H(c.normal,l)>1e-6)?void 0:[l]}#xe(e){const n=Math.sinh(this.#b)/Math.hypot(e[0],e[1],e[2]);return!!Ni(this.#d,[...$(e.slice(0,3),n),Math.cosh(this.#b)])}#k(e){const n=Math.hypot(e[0],e[1],e[2]),i=$(e.slice(0,3),1/n);let[s,r]=[4,!1];for(let a=0;a<this.#_.length;a+=12){const[o,l,c,h,u,d,p,g]=this.#_.subarray(a,a+8),y=Math.max(-1,Math.min(1,o*i[0]+l*i[1]+c*i[2]));if(y>=h*(e[3]/n)+1e-6)return!1;const v=[i[0]-y*o,i[1]-y*l,i[2]-y*c];if(v[0]*u+v[1]*d+v[2]*p<g*Math.hypot(...v))continue;const m=Math.acos(y)-Math.acos(h);m<s&&([s,r]=[m,a<12*this.#Y])}return r}#B(e,n){const i=2*Lr/this.#n.clientHeight,[s,r]=[e*i,n*i],[a,o,l,c]=[Math.sin(s),Math.cos(s),Math.sin(r),Math.cos(r)],h=[o,0,-a,0,0,1,0,0,a,0,o,0,0,0,0,1],u=[1,0,0,0,0,c,l,0,0,-l,c,0,0,0,0,1];this.#c=We(this.#c,We(h,u)),this.#M()}#F(e){const n=[0,0,0];for(const o of this.#X)Nr[o]?.forEach((l,c)=>n[c]+=l);const i=1-Math.exp(-Math.min(e,100)/wh);if(this.#A=this.#A.map((o,l)=>o+(n[l]*yh-o)*i),Math.hypot(...this.#A)<.003)return this.#A=[0,0,0],!1;const[s,r,a]=$(this.#A,Math.min(e,100)/1e3);return this.#N([s,r,-a]),!0}#ue=e=>{const n=e.target instanceof HTMLElement&&e.target.closest("input, select, textarea");!this.enabled||n||e.metaKey||e.ctrlKey||e.altKey||(e.code==="KeyR"&&this.reset(),Nr[e.code]&&(e.preventDefault(),this.#X.add(e.code)))};#$=e=>{this.enabled&&(this.#n.focus({preventScroll:!0}),this.#n.setPointerCapture(e.pointerId),this.#m.set(e.pointerId,{x:e.clientX,y:e.clientY}))};#_e=e=>{const n=this.#m.get(e.pointerId);if(!n||!this.enabled)return;const i={x:e.clientX,y:e.clientY},s=[...this.#m].find(([r])=>r!==e.pointerId)?.[1];this.#m.set(e.pointerId,i),s?this.#N([0,0,Math.log(ca(n,i,s))]):this.#B(i.x-n.x,i.y-n.y)};#q=e=>{this.#m.delete(e.pointerId)};#ce=e=>{this.enabled&&(e.preventDefault(),this.#N([0,0,fa(e)]))}}const Fr={high:{density:1/0,minEdgeSize:.005,firstVertices:1e5,maxVertices:6e5,minEdges:6e4,off:.3,minScale:.35,storeSize:1536,storeMoving:!0,densitySize:512,walkGroups:512,minWalkGroups:256,samples:3,plain:!1},low:{density:1.5,minEdgeSize:.015,firstVertices:15e3,maxVertices:15e3,minEdges:5e3,off:.1,minScale:.25,storeSize:512,storeMoving:!1,densitySize:256,walkGroups:64,minWalkGroups:16,samples:1,plain:!0}},kh=()=>matchMedia("(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 600px)").matches,Th=`// Matches Frame in renderer.ts.
struct Frame {
  viewProj: mat4x4f,
  // The animation's isometry, acting on hyperboloid points (v, t).
  isometry: mat4x4f,
  eye: vec3f,
  // Size of a pixel at distance 1 along the view direction.
  pixel: f32,
  right: vec3f,
  // |eye|² - 1
  outside: f32,
  up: vec3f,
  // Device pixels per CSS pixel.
  density: f32,
  forward: vec3f,
  distance: f32,
  background: vec3f,
  // How far the far side of the ball fades into the background.
  fade: f32,
  foreground: vec3f,
  // Radius of the tree's tubes at the centre of the ball.
  tube: f32,
  viewport: vec2f,
  // How far from its place an edge can be drawn, in pixels.
  off: f32,
  // The generator whose vertex next to the origin is held, from 1. Negative if it is its edge.
  held: f32,
  // Color, and hyperbolic length of edges, for each generator. The length is negative if they are hidden.
  generators: array<vec4f, 4>,
  // The mark on the vertices to show. See mark in wasm/src/tree.rs.
  shown: f32,
}

@group(0) @binding(0) var<uniform> frame: Frame;

// The corners of a triangle that covers everything being drawn to.
fn screenCorner(i: u32) -> vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

@vertex
fn screenVertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return screenCorner(i);
}

struct CubeVarying {
  @builtin(position) position: vec4f,
  // From -1 to 1 each way, with v going down.
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) face: u32,
}

// For drawing to a face of a cube map.
@vertex
fn cubeVertex(@builtin(vertex_index) i: u32, @builtin(instance_index) face: u32) -> CubeVarying {
  let p = screenCorner(i);
  return CubeVarying(p, vec2f(p.x, -p.y), face);
}

// Matches the look uniforms in renderer.ts.
struct Look {
  opacity: f32,
  outline: f32,
  // The part of the texture drawn to, along each side.
  scale: f32,
}

// Radius of a vertex, in tube radii.
const NODE = 1.7;

fn cmul(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

// The color with these logs of the amounts of light.
fn fromLogs(logs: vec3f) -> vec3f {
  let light = exp(logs);
  return select(1.055 * pow(light, vec3f(1.0 / 2.4)) - 0.055, 12.92 * light, light <= vec3f(0.0031308));
}

// The view ray through a place on the canvas, going a distance of 1 along the view direction.
fn viewRay(position: vec2f) -> vec3f {
  let offset = (position - frame.viewport / 2.0) * frame.pixel;
  return frame.forward + offset.x * frame.right - offset.y * frame.up;
}

// Where a view ray meets the sphere.
struct Hits {
  // Distances along the view direction, which are negative behind the eye, or if it misses.
  near: f32,
  far: f32,
  // The places on the near and far side, which mean nothing if those are negative.
  front: vec3f,
  back: vec3f,
  // Cosine of the angle between the ray and the sphere's normal.
  facing: f32,
}

fn castRay(position: vec2f) -> Hits {
  let ray = viewRay(position);
  let a = dot(ray, ray);
  let b = dot(ray, frame.eye);
  let disc = b * b - a * frame.outside;
  if (disc <= 0.0) { return Hits(-1.0, -1.0, vec3f(0.0), vec3f(0.0), 0.0); }
  let root = sqrt(disc);
  // Avoids cancellation when the eye is close to the sphere.
  let near = frame.outside / (root - b);
  let far = (root - b) / a;
  return Hits(near, far, normalize(frame.eye + near * ray), normalize(frame.eye + far * ray), root / sqrt(a));
}

// How much of the background's color there is at p. It depends on the depth through the ball.
fn fogAt(p: vec3f) -> f32 {
  let depth = dot(p - frame.eye, frame.forward);
  return clamp((depth - frame.distance + 1.0) / 2.0, 0.0, 1.0) * frame.fade;
}

// Fades a color into the background, by up to \`strength\` times the usual amount.
fn fog(color: vec3f, p: vec3f, strength: f32) -> vec3f {
  return mix(color, frame.background, fogAt(p) * strength);
}

// The hyperboloid point (v, t), moved by the animation.
fn moved(v: vec3f) -> vec4f {
  return frame.isometry * vec4f(v, sqrt(1.0 + dot(v, v)));
}

fn toBall(x: vec4f) -> vec3f {
  return x.xyz / (x.w + 1.0);
}

// World size of a pixel at p.
fn pixelAt(p: vec3f) -> f32 {
  return frame.pixel * max(dot(p - frame.eye, frame.forward), 1e-4);
}

// Radius at p of a tube with constant hyperbolic radius.
fn tubeRadius(p: vec3f) -> f32 {
  return frame.tube * max(1.0 - dot(p, p), 0.0);
}

// Whether a vertex isn't hidden, along with the edges to it. The mark comes after its place.
fn isShown(vertex: vec4f) -> bool {
  return (u32(vertex.w) & u32(frame.shown)) != 0u;
}

// Whether a vertex at p is big enough to draw.
fn nodeShown(p: vec3f) -> bool {
  return tubeRadius(p) >= 0.6 * pixelAt(p) * frame.density;
}

// Whether a vertex is held. Those next to the origin come after it, in the order of the generators.
fn nodeHeld(vertex: u32) -> bool {
  return vertex > 0u && frame.held == f32(vertex);
}

// Where a clip position is on screen, in pixels from the middle.
fn onScreen(p: vec4f) -> vec2f {
  return p.xy / max(p.w, 1e-6) * frame.viewport / 2.0;
}

// Thin tubes are drawn at least this many pixels wide from the middle to the side.
fn leastRadius() -> f32 {
  return 0.6 * frame.density;
}

// Pixels along each side of the smallest and largest tiles in cover.wgsl.
const TILE = 8.0;
const LARGEST_TILE = 128.0;

fn tileCount(size: f32) -> vec2u {
  return vec2u(ceil(frame.viewport / size));
}
`,Ah=`// Draws the Dirichlet domain: its faces as tinted glass, and its edges, along
// with the curves where it meets the boundary sphere, as lines. There can be
// symbols on the faces, to show how they are glued together.
//
// The faces are flat in the Klein model, where they are divided up, and curve
// when their points are moved to the Poincaré ball.

struct Domain {
  // Undoes the change of base point, then applies the animation.
  isometry: mat4x4f,
  // The color of the lines.
  color: vec3f,
  // Of the faces.
  opacity: f32,
  // Of what is unfinished.
  unfinished: vec3f,
  // How many of the openings are unfinished.
  unfinishedCount: f32,
}

// Matches Rim in wasm/src/domain.rs.
struct Rim {
  p: vec4f,
  q: vec4f,
  centre: vec4f,
  plane: vec4f,
}

// A circle where a face meets the sphere, and an arc of it that is on the edge of an
// opening in the domain. Matches Opening in wasm/src/openings.rs.
struct Opening {
  plane: vec4f,
  // The direction of its middle from that of the circle, and the cosine of half its angle.
  arc: vec4f,
  unfinished: vec4f,
}

// Shows how a face is glued to its pair.
struct Symbol {
  // A hyperboloid point on the face, and unit tangents there.
  middle: vec4f,
  right: vec4f,
  up: vec4f,
  // The last entry is which shape it is.
  color: vec4f,
  // From the middle to each side, as tanh of the distance.
  size: f32,
  mirrored: f32,
}

@group(0) @binding(1) var<uniform> domain: Domain;
@group(0) @binding(2) var<storage, read> rims: array<Rim>;
// The color of the face that each rim belongs to, and 1 if any of the cuts reach the piece of it there.
@group(0) @binding(3) var<storage, read> colors: array<vec4f>;
@group(0) @binding(4) var<storage, read> symbols: array<Symbol>;
@group(0) @binding(5) var shapes: texture_2d_array<f32>;
@group(0) @binding(6) var shapeSampler: sampler;
@group(0) @binding(7) var<storage, read> openings: array<Opening>;
// Planes n·x = off that would cut the domain next, given as (n, off).
@group(0) @binding(8) var<storage, read> cuts: array<vec4f>;

override RINGS: u32 = 12;

const UNFINISHED_OPACITY = 0.85;
// The openings are often tiny, so there is a border around them, this many CSS pixels wide.
const UNFINISHED_BORDER = 2.5;

// The ball point for a Klein point k, where m = 1 - |k|². It is given separately
// because it can't be found accurately from k near the sphere.
fn place(k: vec3f, m: f32) -> vec3f {
  let x = domain.isometry * vec4f(k, 1.0);
  return x.xyz / (x.w + sqrt(max(m, 0.0)));
}

struct FaceVarying {
  @builtin(position) position: vec4f,
  @location(0) p: vec3f,
  @location(1) normal: vec3f,
  @location(2) @interpolate(flat) color: vec4f,
  // The Klein point.
  @location(3) k: vec3f,
}

// A strip from the centre of the face out to a piece of its outline.
@vertex
fn faceVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceVarying {
  let rim = rims[ii];
  let end = select(rim.p, rim.q, (vi & 1u) == 1u);
  // Closer together near the outline, which may be on the sphere.
  let s = 1.0 - f32(vi >> 1u) / f32(RINGS);
  let g = s * s;
  let inward = end.xyz - rim.centre.xyz;
  let m = end.w + 2.0 * g * dot(end.xyz, inward) - g * g * dot(inward, inward);
  let p = place(end.xyz - g * inward, m);

  // In the ball the face is part of a sphere, or a plane through the origin.
  let plane = domain.isometry * rim.plane;
  return FaceVarying(frame.viewProj * vec4f(p, 1.0), p, plane.xyz - plane.w * p, colors[ii], end.xyz - g * inward);
}

@fragment
fn faceFragment(in: FaceVarying) -> @location(0) vec4f {
  let facing = abs(dot(normalize(in.normal), normalize(frame.eye - in.p)));
  // Denser at a slant, like glass.
  var alpha = domain.opacity * mix(2.2, 1.0, facing);
  var color = in.color.rgb;
  if (in.color.a > 0.0) {
    var past = -1.0;
    for (var i = 0u; i < arrayLength(&cuts); i++) { past = max(past, dot(cuts[i].xyz, in.k) - cuts[i].w); }
    // The buffer is never empty, but a plane of zeros cuts nothing.
    if (past > 1e-5) {
      color = domain.unfinished;
      alpha = UNFINISHED_OPACITY;
    }
  }
  return vec4f(fog(color * mix(0.75, 1.0, facing), in.p, 0.5) * alpha, alpha);
}

struct LineVarying {
  @builtin(position) position: vec4f,
  @location(0) p: vec3f,
}

@vertex
fn lineVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> LineVarying {
  let rim = rims[ii];
  let a = place(rim.p.xyz, rim.p.w);
  let b = place(rim.q.xyz, rim.q.w);
  let p = select(a, b, vi > 1u);
  let side = normalize(cross(b - a, frame.eye - p) + 1e-12 * frame.right);
  let radius = max(0.5 * tubeRadius(p), 0.8 * frame.density * pixelAt(p));
  let q = p + side * (f32(vi & 1u) * 2.0 - 1.0) * radius;
  return LineVarying(frame.viewProj * vec4f(q, 1.0), p);
}

@fragment
fn lineFragment(in: LineVarying) -> @location(0) vec4f {
  return vec4f(fog(domain.color, in.p, 0.8), 1.0);
}

// Along each side of a symbol.
const SYMBOL_CELLS = 8u;

struct SymbolVarying {
  @builtin(position) position: vec4f,
  @location(0) p: vec3f,
  @location(1) at: vec2f,
  @location(2) @interpolate(flat) color: vec4f,
}

// A square in the plane of the face, divided up as it is curved in the ball.
@vertex
fn symbolVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> SymbolVarying {
  let symbol = symbols[ii];
  var corners = array(vec2u(0u, 0u), vec2u(1u, 0u), vec2u(0u, 1u), vec2u(0u, 1u), vec2u(1u, 0u), vec2u(1u, 1u));
  var corner = corners[vi % 6u];
  // Keeps the front on the outside of the domain.
  if (symbol.mirrored > 0.0) { corner = corner.yx; }
  let cell = vi / 6u;
  let at = vec2f(vec2u(cell % SYMBOL_CELLS, cell / SYMBOL_CELLS) + corner) / f32(SYMBOL_CELLS) * 2.0 - 1.0;
  let k = at * symbol.size;
  let x = domain.isometry * (symbol.middle + k.x * symbol.right + k.y * symbol.up);
  let p = x.xyz / (x.w + sqrt(max(1.0 - dot(k, k), 0.0)));
  return SymbolVarying(frame.viewProj * vec4f(p, 1.0), p, vec2f(at.x, -at.y) * 0.5 + 0.5, symbol.color);
}

@fragment
fn symbolFragment(in: SymbolVarying) -> @location(0) vec4f {
  let alpha = 0.9 * textureSample(shapes, shapeSampler, in.at, u32(in.color.w)).r;
  return vec4f(fog(in.color.rgb, in.p, 0.8) * alpha, alpha);
}

// Whether to draw the far side of the sphere, or the near side.
override FAR: f32 = 0.0;

// How far a point of the sphere is outside a circle, if the nearest point of the circle is in
// this arc of it. Otherwise it is further than anything can be.
fn arcDistance(opening: Opening, v: vec3f) -> f32 {
  let height = clamp(dot(opening.plane.xyz, v), -1.0, 1.0);
  let side = v - height * opening.plane.xyz;
  if (dot(side, opening.arc.xyz) < opening.arc.w * length(side)) { return 4.0; }
  return acos(height) - acos(opening.plane.w);
}

// Fills the openings of the domain that would change if more faces were found.
@fragment
fn openingFragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let hits = castRay(position.xy);
  let depth = select(hits.near, hits.far, FAR > 0.0);
  if (depth <= 0.0) { discard; }
  let u = select(hits.front, hits.back, FAR > 0.0);

  // Undoes the isometry. Its inverse is its transpose, but for some signs.
  let moved = vec4f(u, -1.0) * domain.isometry;
  let v = normalize(moved.xyz);
  // Here the sphere is stretched by this much from where it is in the domain.
  let stretch = length(moved.xyz);
  let border = UNFINISHED_BORDER * frame.density * frame.pixel * depth * stretch;
  // The unfinished ones come first, as there are few of them, and most pixels aren't near any.
  let count = u32(domain.unfinishedCount);
  var nearest = 4.0;
  var edge = 4.0;
  var filled = true;
  for (var i = 0u; i < count; i++) {
    let away = arcDistance(openings[i], v);
    if (dot(openings[i].plane.xyz, v) >= openings[i].plane.w) { filled = false; }
    nearest = min(nearest, away);
    edge = min(edge, abs(away));
  }
  // The nearest arc is on the edge of the same opening, so there can't be a nearer finished one.
  for (var i = count; filled && i < arrayLength(&openings); i++) {
    if (dot(openings[i].plane.xyz, v) >= openings[i].plane.w || arcDistance(openings[i], v) < nearest) { filled = false; }
  }
  let alpha = UNFINISHED_OPACITY * select(1.0 - smoothstep(0.6 * border, border, edge), 1.0, filled);
  if (alpha == 0.0) { discard; }
  return vec4f(fog(domain.unfinished, u, 0.5) * alpha, alpha);
}
`,Mh=`// Finds where the near side of the limit set hides everything behind it, so that the
// edges there needn't be drawn. The canvas is divided into square tiles, and each gets the
// lowest opacity in it. Then the same is done with tiles four times the size, twice.

@group(0) @binding(1) var front: texture_2d<f32>;
@group(0) @binding(2) var<uniform> look: Look;
// The smallest tiles, row by row, and then each larger size.
@group(0) @binding(3) var<storage, read_write> cover: array<f32>;
@group(0) @binding(4) var smooth_sampler: sampler;

@compute @workgroup_size(8, 8)
fn smallest(@builtin(global_invocation_id) id: vec3u) {
  let tiles = tileCount(TILE);
  if (any(id.xy >= tiles)) { return; }
  let corner = vec2f(id.xy) * TILE;
  // The texels that are blended for any pixel of the tile.
  let end = vec2i(ceil(frame.viewport * look.scale)) - 1;
  let low = clamp(vec2i(floor(corner * look.scale - 0.5)), vec2i(0), end);
  let high = clamp(vec2i(ceil((corner + TILE) * look.scale + 0.5)), vec2i(0), end);
  var least = 1.0;
  // Four at a time.
  let size = vec2f(textureDimensions(front));
  for (var y = low.y; y <= high.y; y += 2) {
    for (var x = low.x; x <= high.x; x += 2) {
      let middle = vec2f(f32(x), f32(y)) + 1.0;
      // Nothing is drawn outside the ball, and its outline hides what is at the edge.
      let ray = normalize(viewRay(middle / look.scale));
      if (length(cross(frame.eye, ray)) > 1.0 - frame.pixel * frame.distance) { continue; }
      let found = textureGather(3, front, smooth_sampler, middle / size);
      least = min(least, min(min(found.x, found.y), min(found.z, found.w)));
    }
  }
  cover[id.y * tiles.x + id.x] = least * look.opacity;
}

override SIZE: f32 = 32.0;

@compute @workgroup_size(8, 8)
fn larger(@builtin(global_invocation_id) id: vec3u) {
  let tiles = tileCount(SIZE);
  if (any(id.xy >= tiles)) { return; }
  // Where the tiles that this is made from start.
  var first = 0u;
  for (var size = TILE; size * 4.0 < SIZE; size *= 4.0) {
    let before = tileCount(size);
    first += before.x * before.y;
  }
  let parts = tileCount(SIZE / 4.0);
  var least = 1.0;
  for (var y = 4u * id.y; y < min(4u * id.y + 4u, parts.y); y++) {
    for (var x = 4u * id.x; x < min(4u * id.x + 4u, parts.x); x++) {
      least = min(least, cover[first + y * parts.x + x]);
    }
  }
  cover[first + parts.x * parts.y + id.y * tiles.x + id.x] = least;
}
`,Ih=`// Sorts the edges into levels of detail by how curved they look on screen, leaving
// out the ones that can't be seen, and picks the vertices big enough to draw.

struct Draw {
  vertexCount: u32,
  instanceCount: atomic<u32>,
  firstVertex: u32,
  firstInstance: u32,
}

@group(0) @binding(1) var<storage, read> vertices: array<vec4f>;
@group(0) @binding(2) var<storage, read> edges: array<vec2u>;
// Each level of detail, then the small vertices and the large ones.
@group(0) @binding(3) var<storage, read_write> draws: array<Draw>;
// The edges at each level in turn. There is room for all of them at every level.
@group(0) @binding(4) var<storage, read_write> visible: array<u32>;
// The vertices to draw, all in one list. With a second one for large vertices, Adreno 6xx GPUs lost them.
@group(0) @binding(5) var<storage, read_write> nodes: array<u32>;
// How opaque the limit set is in front of each part of the canvas. See cover.wgsl.
@group(1) @binding(0) var<storage, read> cover: array<f32>;

const INDEX_MASK = 0x0fffffffu;
// Anything that shows through the limit set less than this is left out.
const BARELY_SEEN = 0.02;
// The same as frame.off, for an edge that is only just seen.
const MOST_OFF = 2.0;

// Clip coordinates are compared with a margin, as edges curve.
fn offScreen(a: vec4f, b: vec4f) -> bool {
  let m = 1.2;
  return (a.x > m * a.w && b.x > m * b.w) || (a.x < -m * a.w && b.x < -m * b.w)
    || (a.y > m * a.w && b.y > m * b.w) || (a.y < -m * a.w && b.y < -m * b.w)
    || (a.w <= 0.0 && b.w <= 0.0);
}

// How wide a tube is drawn at p, in pixels from its middle to its side.
fn drawnRadius(p: vec3f) -> f32 {
  return max(tubeRadius(p) / pixelAt(p), leastRadius());
}

// The lowest opacity of the limit set in front of this rectangle, in pixels from the middle
// of the canvas. Only a few tiles are checked, so it isn't known for a very large one.
fn covered(low: vec2f, high: vec2f) -> f32 {
  let size = max(high.x - low.x, high.y - low.y);
  var tile = TILE;
  var tiles = tileCount(tile);
  var start = 0u;
  while (size > 3.0 * tile) {
    start += tiles.x * tiles.y;
    tile *= 4.0;
    tiles = tileCount(tile);
    if (tile > LARGEST_TILE) { return 0.0; }
  }
  // Upside down, as the tiles go down from the top.
  let corner = vec2f(low.x, -high.y) + frame.viewport / 2.0;
  let first = vec2u(clamp(corner / tile, vec2f(0.0), vec2f(tiles - 1u)));
  let last = vec2u(clamp((corner + high - low) / tile, vec2f(0.0), vec2f(tiles - 1u)));
  var least = 1.0;
  for (var y = first.y; y <= last.y; y++) {
    for (var x = first.x; x <= last.x; x++) {
      least = min(least, cover[start + y * tiles.x + x]);
    }
  }
  return least;
}

@compute @workgroup_size(64)
fn cullEdges(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&edges)) { return; }
  let edge = edges[i];
  let first = vertices[edge.x];
  let second = vertices[edge.y & INDEX_MASK];
  if (!isShown(first) || !isShown(second) || frame.generators[edge.y >> 28u].w < 0.0) { return; }
  let x = moved(first.xyz);
  let y = moved(second.xyz);
  let a = toBall(x);
  let b = toBall(y);
  let clipA = frame.viewProj * vec4f(a, 1.0);
  let clipB = frame.viewProj * vec4f(b, 1.0);
  if (offScreen(clipA, clipB)) { return; }

  let size = distance(a, b) / pixelAt((a + b) / 2.0);
  if (size < 0.5) { return; }

  // How far a straight line between the ends would be from the middle of the edge, or
  // from its sides, in pixels.
  let sum = x + y;
  let middle = toBall(sum / sqrt(max(sum.w * sum.w - dot(sum.xyz, sum.xyz), 1e-12)));
  let start = onScreen(clipA);
  let along = onScreen(clipB) - start;
  let across = onScreen(frame.viewProj * vec4f(middle, 1.0)) - start;
  let bend = length(across - along * clamp(dot(across, along) / max(dot(along, along), 1e-6), 0.0, 1.0));
  let bulge = abs(drawnRadius(middle) - (drawnRadius(a) + drawnRadius(b)) / 2.0);
  // The pieces of a long edge are longer than the rest near its middle.
  let quarter = max(frame.generators[edge.y >> 28u].w, 1e-3) / 4.0;
  let uneven = quarter / tanh(quarter);
  let curve = max(bend, bulge) * uneven * uneven;

  let radius = max(tubeRadius(a) / pixelAt(a), tubeRadius(b) / pixelAt(b));
  let margin = max(radius, leastRadius()) + bend + 1.0;
  let ends = array(onScreen(clipA), onScreen(clipB));
  let seen = 1.0 - covered(min(ends[0], ends[1]) - margin, max(ends[0], ends[1]) + margin);
  if (seen < BARELY_SEEN) { return; }

  // Cutting an edge into n pieces leaves it 1/n² as far out. That is kept to a part of a
  // pixel, or more for an edge that is only just seen through the limit set.
  let tolerance = min(frame.off / seen, max(frame.off, MOST_OFF));
  let pieces = sqrt(curve / tolerance);
  var level = 0u;
  if (radius * min(4.0 * seen, 1.0) > 2.0 * frame.density && size > 5.0 * radius) {
    // Thick enough for the shape of its ends to show, and long enough to see between its
    // vertices.
    // The rounder the ends have to be, the more pieces there are around them too. With n of
    // them they are 1 - cos(π / 2n) too narrow, as a part of the radius.
    let roundness = radius / tolerance;
    if (roundness < 7.5) {
      level = 6u + u32(pieces > 1.0) + u32(pieces > 2.0) + u32(pieces > 4.0);
    } else if (roundness < 30.0) {
      level = 10u + u32(pieces > 3.0) + u32(pieces > 8.0);
    } else {
      level = 13u;
    }
  } else {
    level = u32(pieces > 1.0) + u32(pieces > 2.0) + u32(pieces > 3.0) + u32(pieces > 5.0) + u32(pieces > 9.0);
  }
  let room = (arrayLength(&edges) + 63u) & ~63u;
  visible[level * room + atomicAdd(&draws[level].instanceCount, 1u)] = i;
}

@compute @workgroup_size(64)
fn cullNodes(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&vertices) || !isShown(vertices[i])) { return; }
  let p = toBall(moved(vertices[i].xyz));
  let clip = frame.viewProj * vec4f(p, 1.0);
  if (offScreen(clip, clip)) { return; }
  let held = nodeHeld(i);
  if (!nodeShown(p) && !held) { return; }
  let radius = NODE * drawnRadius(p);
  let seen = 1.0 - covered(onScreen(clip) - radius - 1.0, onScreen(clip) + radius + 1.0);
  if (seen < BARELY_SEEN && !held) { return; }
  nodes[atomicAdd(&draws[arrayLength(&draws) - 1u].instanceCount, 1u)] = i;
}
`,zh=`// The limit set of a group that isn't discrete, as a map of how often random words lead to
// each place. The counts are kept for the texels of a cube map, and more words are
// followed for as long as nothing changes, which smooths out the noise.
//
// A letter takes a limit point to another. So a walk that starts from a limit point, and
// puts one letter after another in front of the word, gives a limit point at every step.
// As long as no two letters cancel, rounding errors shrink along the way.

// Matches Letter in wasm/src/walk.rs.
struct Letter {
  ab: vec4f,
  cd: vec4f,
  inverse: u32,
  label: u32,
  start: vec4f,
}

// Matches the density uniforms in renderer.ts.
struct Density {
  // Colors for g₁, g₁⁻¹, g₂, g₂⁻¹, as the logs of the amounts of light.
  colors: array<vec4f, 4>,
  // Texels along each side of a face.
  size: u32,
  // How many times the walks have been run before.
  batch: u32,
  // How many points have been counted, including this time.
  total: f32,
  colored: u32,
  foreground: vec3f,
}

// How often a texel was reached, and the sum of the colors.
struct Texel {
  count: atomic<u32>,
  r: atomic<u32>,
  g: atomic<u32>,
  b: atomic<u32>,
}

@group(0) @binding(1) var<uniform> density: Density;
@group(0) @binding(2) var<storage, read> letters: array<Letter>;
@group(0) @binding(3) var<storage, read_write> texels: array<Texel>;

// The logs of the amounts of light are from -4 to 0. They are added up in units of this.
const COLOR_UNIT = 1.0 / 64.0;
// Only the colors of this many points are added up for a texel, so as not to overflow.
const MAX_COLORS = 1u << 22u;

fn random(state: ptr<function, u32>) -> f32 {
  *state = *state * 747796405u + 2891336453u;
  let x = ((*state >> ((*state >> 28u) + 4u)) ^ *state) * 277803737u;
  return f32(((x >> 22u) ^ x) >> 8u) / 16777216.0;
}

// The texel that a point of the sphere is in. The faces are laid out as in a cube texture.
fn texelAt(p: vec3f) -> u32 {
  let a = abs(p);
  var face = 0u;
  var uv = vec2f(0.0);
  if (a.x >= a.y && a.x >= a.z) {
    face = select(1u, 0u, p.x > 0.0);
    uv = vec2f(select(p.z, -p.z, p.x > 0.0), -p.y) / a.x;
  } else if (a.y >= a.z) {
    face = select(3u, 2u, p.y > 0.0);
    uv = vec2f(p.x, select(-p.z, p.z, p.y > 0.0)) / a.y;
  } else {
    face = select(5u, 4u, p.z > 0.0);
    uv = vec2f(select(-p.x, p.x, p.z > 0.0), -p.y) / a.z;
  }
  let at = min(vec2u((uv + 1.0) / 2.0 * f32(density.size)), vec2u(density.size - 1u));
  return (face * density.size + at.y) * density.size + at.x;
}

override WALKS: u32 = 64;
override STEPS: u32 = 160;
// The first steps only spread the walks out.
override SKIPPED: u32 = 32;

@compute @workgroup_size(WALKS)
fn walk(@builtin(global_invocation_id) id: vec3u) {
  // The same walks each time, so that the noise stays still as the group changes.
  var state = (id.x + density.batch * 65536u) * 2654435769u + 12345u;
  random(&state);
  let count = arrayLength(&letters);
  var last = id.x % count;
  var s = letters[last].start;
  var color = vec3f(0.0);
  var before = vec2u(0u);

  for (var k = 0u; k < STEPS; k++) {
    // A letter is picked in proportion to how much it shrinks areas here. Words that lead
    // to small places are then followed less, in the way that they are drawn smaller for a
    // discrete group.
    var next: array<vec4f, 4>;
    var weights: array<f32, 4>;
    var sum = 0.0;
    for (var i = 0u; i < count; i++) {
      weights[i] = 0.0;
      if (letters[last].inverse == i) { continue; }
      let ab = letters[i].ab;
      let cd = letters[i].cd;
      let t = vec4f(cmul(ab.xy, s.xy) + cmul(ab.zw, s.zw), cmul(cd.xy, s.xy) + cmul(cd.zw, s.zw));
      let size = dot(t, t);
      next[i] = t / sqrt(size);
      weights[i] = 1.0 / (size * size);
      sum += weights[i];
    }
    var left = random(&state) * sum;
    var pick = 0u;
    for (var i = 0u; i < count; i++) {
      if (weights[i] == 0.0) { continue; }
      pick = i;
      left -= weights[i];
      if (left < 0.0) { break; }
    }
    s = next[pick];
    last = pick;
    let label = letters[pick].label;
    if (k >= SKIPPED) {
      // Mixed as in limit.wgsl.
      color = mix(mix(density.colors[label].rgb, density.colors[before.x].rgb, 0.2), density.colors[before.y].rgb, 0.08);
      let w = cmul(s.xy, vec2f(s.z, -s.w));
      let texel = texelAt(vec3f(2.0 * w.x, -2.0 * w.y, dot(s.xy, s.xy) - dot(s.zw, s.zw)));
      let c = vec3u(-color / COLOR_UNIT + 0.5);
      let found = atomicAdd(&texels[texel].count, 1u);
      if (density.colored != 0u && found < MAX_COLORS) {
        atomicAdd(&texels[texel].r, c.r);
        atomicAdd(&texels[texel].g, c.g);
        atomicAdd(&texels[texel].b, c.b);
      }
    }
    before = vec2u(label, before.x);
  }
}

// Turns the counts into a cube texture, with colors multiplied by opacity.

struct Counted { count: u32, r: u32, g: u32, b: u32 }
@group(0) @binding(3) var<storage, read> counted: array<Counted>;

// How dense it has to be to look mostly solid, where 1 would be evenly spread.
const SOLID = 0.03;

@fragment
fn faceFragment(in: CubeVarying) -> @location(0) vec4f {
  let at = vec2u(in.position.xy);
  // Averaged with the texels around it, so that thin strands are easier to see and there is
  // less noise.
  var count = 0.0;
  var colors = vec4f(0.0);
  var texels = 0.0;
  for (var y = max(at.y, 1u) - 1u; y <= min(at.y + 1u, density.size - 1u); y++) {
    for (var x = max(at.x, 1u) - 1u; x <= min(at.x + 1u, density.size - 1u); x++) {
      let texel = counted[(in.face * density.size + y) * density.size + x];
      count += f32(texel.count);
      colors += vec4f(f32(texel.r), f32(texel.g), f32(texel.b), f32(min(texel.count, MAX_COLORS)));
      texels += 1.0;
    }
  }
  if (count == 0.0) { return vec4f(0.0); }
  // The part of the sphere that a texel covers.
  let side = 2.0 / f32(density.size);
  let area = side * side * pow(1.0 + dot(in.uv, in.uv), -1.5) / 12.5663706;
  // The root shows the places that are rarely reached too, though faintly.
  let alpha = 1.0 - exp(-sqrt(count / (texels * density.total * area * SOLID)));
  var color = density.foreground;
  if (density.colored != 0u) { color = fromLogs(-colors.rgb / colors.a * COLOR_UNIT); }
  return vec4f(color * alpha, alpha);
}
`,Rh=`// Draws the limit set on the sphere, by working out how far each pixel is from it.
//
// A pixel's boundary point z is moved into the Dirichlet domain D of the group
// by repeatedly applying whichever face element shrinks it most (that is, has
// the largest derivative at z). If z is in the domain of discontinuity this ends
// after a few steps. If z is a limit point it never does, and the derivative of
// the product γ of the steps grows without bound.
//
// Known limit points L near D are then pulled back: γ⁻¹L is a limit point close to
// z, and the distance to the nearest of them is the pixel's distance to the limit
// set. It is exact for that limit point, however far in the view is zoomed. The points
// L are chosen in wasm/src/domain.rs so that one of them is about the nearest there is.
//
// Points are spinors: a unit vector (z, w) in ℂ² for the boundary point z / w.

// Matches Step in wasm/src/domain.rs.
struct Step {
  row: vec4f,
  ab: vec4f,
  cd: vec4f,
  // The word of the inverse: where its first letters are in \`words\`, and those of its
  // own inverse; its length; and how many letters are stored of each, 16 bits each.
  word: vec4u,
}

// Matches the limit uniforms in renderer.ts.
struct Limit {
  // The element applied before any steps: undoes the animation and moves the
  // base point to the origin.
  startAB: vec4f,
  startCD: vec4f,
  // Colors for g₁, g₁⁻¹, g₂, g₂⁻¹, as the logs of the amounts of light.
  letters: array<vec4f, 4>,
  // The faces of D come first in the steps, then the shortcuts.
  stepCount: u32,
  faceCount: u32,
  pointCount: u32,
  // Whether to color by the first letters of the address.
  colored: u32,
  // Resolution relative to the canvas.
  scale: f32,
  // Half the width of the drawn line, in CSS pixels.
  lineWidth: f32,
  // Whether the limit set is the whole sphere.
  full: u32,
  // The most steps to take before giving up on reaching D.
  maxSteps: u32,
}

@group(0) @binding(1) var<uniform> limit: Limit;
@group(0) @binding(2) var<storage, read> steps: array<Step>;
@group(0) @binding(3) var<storage, read> points: array<vec4f>;
@group(0) @binding(6) var<storage, read> words: array<u32>;
// How many letters cancel between the words of each pair of faces, 16 bits each.
@group(0) @binding(7) var<storage, read> cancellations: array<u32>;
// Which steps to try in each cell of a grid on the sphere. See \`grid\` in domain.rs.
@group(0) @binding(8) var<storage, read> grid: array<u32>;

struct Mat { ab: vec4f, cd: vec4f }

fn apply(m: Mat, s: vec4f) -> vec4f {
  return vec4f(cmul(m.ab.xy, s.xy) + cmul(m.ab.zw, s.zw), cmul(m.cd.xy, s.xy) + cmul(m.cd.zw, s.zw));
}

fn mul(m: Mat, n: Mat) -> Mat {
  let left = apply(m, vec4f(n.ab.xy, n.cd.xy));
  let right = apply(m, vec4f(n.ab.zw, n.cd.zw));
  return Mat(vec4f(left.xy, right.xy), vec4f(left.zw, right.zw));
}

fn inverse(m: Mat) -> Mat {
  return Mat(vec4f(m.cd.zw, -m.ab.zw), vec4f(-m.cd.xy, m.ab.xy));
}

fn fromSphere(n: vec3f) -> vec4f {
  if (n.z < 0.0) {
    let w = sqrt((1.0 - n.z) / 2.0);
    return vec4f(n.x, -n.y, 2.0 * w * w, 0.0) / (2.0 * w);
  }
  let z = sqrt((1.0 + n.z) / 2.0);
  return vec4f(2.0 * z * z, 0.0, n.x, n.y) / (2.0 * z);
}

fn toSphere(s: vec4f) -> vec3f {
  let z = cmul(s.xy, vec2f(s.z, -s.w));
  return vec3f(2.0 * z.x, -2.0 * z.y, dot(s.xy, s.xy) - dot(s.zw, s.zw));
}

// Sixteen letters of a stored word, from the i-th on, at two bits each.
fn lettersAt(word: u32, i: u32) -> u32 {
  let k = word + (i >> 4u);
  let shift = 2u * (i & 15u);
  if (shift == 0u) { return words[k]; }
  return (words[k] >> shift) | (words[k + 1u] << (32u - shift));
}

// How many letters are the same, of \`most\` from the i-th of a and the j-th of b.
fn matching(a: u32, i: u32, b: u32, j: u32, most: u32) -> u32 {
  for (var n = 0u; n < most; n += 16u) {
    let differ = lettersAt(a, i + n) ^ lettersAt(b, j + n);
    if (differ != 0u) { return min(most, n + (countTrailingZeros(differ) >> 1u)); }
  }
  return most;
}

// The letters \`start\` to \`end\` of the word of a step.
struct Piece { step: u32, start: u32, end: u32 }

// The words of the steps can be very long, and mostly cancel each other. So their
// product, freely reduced, is kept as the pieces of them that are left.
const MAX_PIECES = 24u;
struct Product {
  pieces: array<Piece, MAX_PIECES>,
  count: u32,
  // Set once it can't be followed. It is left alone after that, as its first letters
  // are unlikely to change.
  frozen: bool,
}

fn append(product: ptr<function, Product>, step: u32) {
  if ((*product).frozen) { return; }
  let next = steps[step].word;
  // How many letters of it have cancelled.
  var start = 0u;
  var count = (*product).count;
  var end = 0u;
  while (count > 0u) {
    let last = (*product).pieces[count - 1u];
    end = last.end;
    if (start == next.z) { break; }
    // The end of the last piece cancels where its inverse matches the new word.
    let before = steps[last.step].word;
    let gone = before.z - last.end;
    let most = min(last.end - last.start, next.z - start);
    let known = min(most, min(max(before.w >> 16u, gone) - gone, max(next.w & 0xffffu, start) - start));
    var n = 0u;
    if (gone == 0u && start == 0u && last.step < limit.faceCount && step < limit.faceCount) {
      let pair = last.step * limit.faceCount + step;
      n = min(known, (cancellations[pair >> 1u] >> (16u * (pair & 1u))) & 0xffffu);
    } else {
      n = matching(before.y, gone, next.x, start, known);
    }
    if (n == known && known < most) {
      (*product).frozen = true;
      return;
    }
    start += n;
    end -= n;
    if (end > last.start) { break; }
    count--;
  }
  if (start < next.z && count == MAX_PIECES) {
    (*product).frozen = true;
    return;
  }
  if (count > 0u) { (*product).pieces[count - 1u].end = end; }
  if (start < next.z) {
    (*product).pieces[count] = Piece(step, start, next.z);
    count++;
  }
  (*product).count = count;
}

// The first letter sets the color, and later ones shift it by less and less. They mix
// roughly as paints do, by multiplying the amounts of light: averaging the logs.
fn productColor(product: ptr<function, Product>) -> vec3f {
  var weights = array<f32, 3>(1.0, 0.2, 0.08);
  var color = vec3f(0.0);
  var found = 0u;
  for (var k = 0u; k < (*product).count && found < 3u; k++) {
    let piece = (*product).pieces[k];
    let word = steps[piece.step].word;
    for (var i = piece.start; i < min(piece.end, word.w & 0xffffu) && found < 3u; i++) {
      color = mix(color, limit.letters[lettersAt(word.x, i) & 3u].rgb, weights[found]);
      found++;
    }
  }
  if (found == 0u) { return frame.foreground; }
  return fromLogs(color);
}

// The cell of the grid that a point of the sphere is in. Matches \`grid\` in domain.rs.
const GRID = 16.0;
fn gridCell(v: vec3f) -> u32 {
  let a = abs(v);
  var side = 4u;
  var p = v.xyz;
  if (a.x >= a.y && a.x >= a.z) { side = 0u; p = v.yzx; } else if (a.y >= a.z) { side = 2u; p = v.zxy; }
  let xy = vec2u(clamp((p.xy / abs(p.z) + 1.0) * (GRID / 2.0), vec2f(0.0), vec2f(GRID - 1.0)));
  return ((side + select(0u, 1u, p.z < 0.0)) * u32(GRID) + xy.y) * u32(GRID) + xy.x;
}

struct Address {
  // Chordal distance to the limit set.
  distance: f32,
  // From the first letters of the word taking D to the copy of it that the point is in.
  color: vec3f,
}

fn locate(u: vec3f, footprint: f32) -> Address {
  var moved = Mat(limit.startAB, limit.startCD);
  var s = apply(moved, fromSphere(u));
  var out: Address;
  var product: Product;
  // |γs|², which is one over the derivative of γ.
  var shrink = 1.0;
  // If every point is a limit point, only the start of the address is needed.
  let enough = select(0.02 * footprint, 1e-3, limit.full != 0u);
  for (var k = 0u; ; k++) {
    let l = dot(s, s);
    shrink *= l;
    s /= sqrt(l);
    if (shrink < enough || k == limit.maxSteps) { break; }

    let v = vec4f(1.0, toSphere(s));
    var best = 0.9999;
    var index = -1;
    let cell = 2u * gridCell(v.yzw);
    for (var k = grid[cell]; k < grid[cell + 1u]; k++) {
      let i = i32(grid[k]);
      let l = dot(steps[i].row, v);
      if (l < best) {
        best = l;
        index = i;
      }
    }
    if (index < 0) { break; }
    // Slow progress means the point is close to the fixed point of a (nearly)
    // parabolic element, which is what the shortcuts are for.
    if (best > 0.8) {
      for (var k = grid[cell + 1u]; k < grid[cell + 2u]; k++) {
        let i = i32(grid[k]);
        let l = dot(steps[i].row, v);
        if (l < best) {
          best = l;
          index = i;
        }
      }
    }
    let m = Mat(steps[index].ab, steps[index].cd);
    s = apply(m, s);
    moved = mul(m, moved);
    if (limit.colored != 0u) { append(&product, u32(index)); }
  }

  out.color = productColor(&product);
  if (limit.full != 0u) { return out; }

  // The chordal distance between spinors s and t is 2 |s ∧ t| / (|s| |t|), and
  // the wedge product is unchanged by γ.
  let back = inverse(moved);
  // The squared distance, before scaling, at which a pixel is certainly on the limit
  // set.
  let covered = 0.01 * footprint * footprint / shrink;
  var nearest = 1e9;
  for (var i = 0u; i < limit.pointCount; i++) {
    let t = points[i];
    let wedge = cmul(s.xy, t.zw) - cmul(s.zw, t.xy);
    let pulled = apply(back, t);
    nearest = min(nearest, dot(wedge, wedge) / dot(pulled, pulled));
    if (nearest < covered) { break; }
  }
  out.distance = 2.0 * sqrt(nearest * shrink);
  return out;
}

// Premultiplied color of the sphere at a point u, at depth \`depth\`.
fn surface(u: vec3f, depth: f32, facing: f32) -> vec4f {
  let pixel = frame.pixel * depth / limit.scale;
  let address = locate(u, pixel);
  return line(address.color, address.distance / pixel, u, facing);
}

// Colors a point u whose distance from the limit set is d pixels.
fn line(color: vec3f, d: f32, u: vec3f, facing: f32) -> vec4f {
  let half = limit.lineWidth * frame.density * limit.scale;
  // Seen at a slant, a pixel covers more of the sphere.
  let alpha = 1.0 - smoothstep(half - 0.6, half + 0.6, d * sqrt(max(facing, 0.04)));
  return vec4f(fog(color, u, 0.5) * alpha, alpha);
}

struct Sides {
  @location(0) front: vec4f,
  @location(1) back: vec4f,
}

// Where a pixel is on the sphere, unless there is nothing to draw there.
fn hitsAt(position: vec4f) -> Hits {
  var hits = castRay(position.xy / limit.scale);
  if (limit.pointCount == 0u) {
    hits.near = -1.0;
    hits.far = -1.0;
  }
  return hits;
}

@fragment
fn fragment(@builtin(position) position: vec4f) -> Sides {
  var out: Sides;
  let hits = hitsAt(position);
  if (hits.near > 0.0) { out.front = surface(hits.front, hits.near, hits.facing); }
  if (hits.far > 0.0) { out.back = surface(hits.back, hits.far, hits.facing); }
  return out;
}

// The limit set can also be stored on a cube map, which is quicker to draw from
// when only the camera moves, or for the animation. Each texel has the color of its point, and its
// distance from the limit set in units of this many texels.
const STORED_RANGE = 24.0;

@group(0) @binding(4) var stored: texture_cube<f32>;
@group(0) @binding(5) var stored_sampler: sampler;

@fragment
fn storeFragment(in: CubeVarying) -> @location(0) vec4f {
  let texel = dpdx(in.uv.x);
  let u = in.uv.x;
  let v = in.uv.y;
  var p = vec3f(-u, -v, -1.0);
  switch in.face {
    case 0u: { p = vec3f(1.0, -v, -u); }
    case 1u: { p = vec3f(-1.0, -v, u); }
    case 2u: { p = vec3f(u, 1.0, v); }
    case 3u: { p = vec3f(u, -1.0, -v); }
    case 4u: { p = vec3f(u, -v, 1.0); }
    default: {}
  }
  // Texels cover less of the sphere towards the corners.
  let address = locate(normalize(p), texel * pow(dot(p, p), -0.75));
  return vec4f(address.color, address.distance / (STORED_RANGE * texel));
}

fn storedSurface(u: vec3f, depth: f32, facing: f32) -> vec4f {
  let s = apply(Mat(limit.startAB, limit.startCD), fromSphere(u));
  // How much the store is magnified here.
  let stretch = dot(s, s);
  let found = textureSampleLevel(stored, stored_sampler, toSphere(s / sqrt(stretch)), 0.0);
  // Too far away for its distance to be known.
  if (found.a > 0.995) { return vec4f(0.0); }
  let texel = 2.0 / f32(textureDimensions(stored).x);
  return line(found.rgb, found.a * STORED_RANGE * texel * stretch / (frame.pixel * depth), u, facing);
}

@fragment
fn storedFragment(@builtin(position) position: vec4f) -> Sides {
  var out: Sides;
  let hits = hitsAt(position);
  if (hits.near > 0.0) { out.front = storedSurface(hits.front, hits.near, hits.facing); }
  if (hits.far > 0.0) { out.back = storedSurface(hits.back, hits.far, hits.facing); }
  return out;
}

// If the group isn't discrete, the cube map has how often random words lead to each place
// instead, as colors multiplied by opacity. See density.wgsl.
fn densitySurface(u: vec3f) -> vec4f {
  let s = apply(Mat(limit.startAB, limit.startCD), fromSphere(u));
  let found = textureSampleLevel(stored, stored_sampler, toSphere(s / length(s)), 0.0);
  if (found.a == 0.0) { return vec4f(0.0); }
  return vec4f(fog(found.rgb / found.a, u, 0.5) * found.a, found.a);
}

@fragment
fn densityFragment(@builtin(position) position: vec4f) -> Sides {
  var out: Sides;
  let hits = hitsAt(position);
  if (hits.near > 0.0) { out.front = densitySurface(hits.front); }
  if (hits.far > 0.0) { out.back = densitySurface(hits.back); }
  return out;
}
`,Ph=`// Lays the two sides of the sphere over the canvas: the far side before the tree
// is drawn, and the near side, with the outline, after it.

@group(0) @binding(1) var side: texture_2d<f32>;
@group(0) @binding(2) var smooth_sampler: sampler;
@group(0) @binding(3) var<uniform> look: Look;

@fragment
fn fragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  // Kept off the edge of the part drawn to, past which there is nothing to blend with.
  let texel = clamp(position.xy * look.scale, vec2f(0.5), ceil(frame.viewport * look.scale) - 0.5);
  let limit = textureSampleLevel(side, smooth_sampler, texel / frame.viewport, 0.0) * look.opacity;

  // Distance of the view ray from the origin gives the outline and rim shading.
  let miss = length(cross(frame.eye, normalize(viewRay(position.xy))));
  let pixel = fwidth(miss);
  let ring = clamp(1.3 * frame.density - abs(miss - 1.0) / pixel + 0.5, 0.0, 1.0);
  let rim = select(0.0, 0.1 * pow(miss, 6.0), miss < 1.0);
  let alpha = max(ring, rim) * look.outline;
  return vec4f(frame.foreground * alpha, alpha) + limit * (1.0 - alpha);
}
`,Ch=`// Draws edges as shaded tubes along geodesics and vertices as spheres. Spheres
// are flat shapes facing the camera, as are thin tubes. Thick tubes are the half
// that faces it. Normals are worked out per pixel.
//
// For large trees most of the time goes to how many triangles there are, how much is passed
// along with them, and shading what ends up behind something else.

@group(0) @binding(1) var<storage, read> vertices: array<vec4f>;
@group(0) @binding(2) var<storage, read> edges: array<vec2u>;
@group(0) @binding(3) var<storage, read> visible: array<u32>;

override SEGMENTS: u32 = 1;
// Flat pieces around the half of a tube.
override PIECES: u32 = 1;

// How much larger the vertex and edge that can be dragged are.
const HELD_NODE = 1.6;
const HELD_EDGE = 1.7;
// The width of the thinnest tubes, as a part of leastRadius, and how strong their color is.
const THINNEST = 0.45;
const PALEST = 0.65;

struct EdgeVarying {
  @builtin(position) position: vec4f,
  // Position across the tube, from -1 to 1, then how much of the background's color to use.
  @location(0) across: vec2f,
  // How much of the light, and of the shine, comes from the side and from the front.
  @location(1) light: vec4f,
  @location(2) @interpolate(flat) generator: u32,
}

fn lightFrom() -> vec3f {
  return normalize(-frame.forward + 0.5 * frame.up - 0.4 * frame.right);
}

@vertex
fn edgeVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> EdgeVarying {
  let edge = edges[visible[ii]];
  let generator = edge.y >> 28u;
  let a = moved(vertices[edge.x].xyz);
  let b = moved(vertices[edge.y & 0x0fffffffu].xyz);

  // The geodesic is where the plane through a, b and 0 meets the hyperboloid.
  // u runs along it at constant hyperbolic speed.
  let d = max(frame.generators[generator].w, 1e-3);
  // It stops where the tube meets the sphere at each end. The tube's radius is
  // constant in hyperbolic length, so that is at a fixed distance.
  let inset = min(sqrt(NODE * NODE - 1.0) * 2.0 * frame.tube / d, 0.49);
  let start = select(0.0, inset, nodeShown(toBall(a)));
  let end = 1.0 - select(0.0, inset, nodeShown(toBall(b)));
  // One strip goes along each piece in turn, repeating points in between.
  let repeats = select(1u, 0u, PIECES == 1u);
  let n = 2u * (SEGMENTS + 1u + repeats);
  let i = clamp(vi % n, repeats, 2u * SEGMENTS + 1u + repeats) - repeats;
  let u = mix(start, end, f32(i >> 1u) / f32(SEGMENTS));
  let k = 1.0 / sinh(d);
  let x = (sinh((1.0 - u) * d) * a + sinh(u * d) * b) * k;
  let dx = (cosh(u * d) * b - cosh((1.0 - u) * d) * a) * k;
  let p = toBall(x);
  let tangent = dx.xyz - p * dx.w;

  let toEye = normalize(frame.eye - p);
  let side = normalize(cross(tangent, toEye));
  let front = normalize(cross(side, tangent));
  // Below a pixel or so, tubes get narrower more slowly, and paler. They aren't transparent,
  // as then the GPU couldn't skip what is behind them, which is slower.
  let least = leastRadius() * pixelAt(p);
  // The edges at the origin start there, as it is the first vertex.
  let held = edge.x == 0u && frame.held == -f32(generator + 1u);
  let true_radius = tubeRadius(p) * select(1.0, HELD_EDGE, held);
  let thin = min(true_radius / least, 1.0);
  let radius = max(true_radius, least * mix(THINNEST, 1.0, thin));
  let angle = 3.14159265 * (f32(vi / n + (i & 1u)) / f32(PIECES) - 0.5);
  let s = sin(angle);
  let q = p + (side * s + front * cos(angle)) * radius;

  let light = lightFrom();
  let shine = normalize(light + toEye);
  var out: EdgeVarying;
  out.position = frame.viewProj * vec4f(q, 1.0);
  out.across = vec2f(s, 1.0 - (1.0 - fogAt(p)) * mix(PALEST, 1.0, thin));
  out.light = vec4f(dot(side, light), dot(front, light), dot(side, shine), dot(front, shine));
  out.generator = generator;
  return out;
}

@fragment
fn edgeFragment(in: EdgeVarying) -> @location(0) vec4f {
  let s = clamp(in.across.x, -1.0, 1.0);
  let front = sqrt(1.0 - s * s);
  let color = lit(frame.generators[in.generator].rgb, in.light.x * s + in.light.y * front, in.light.z * s + in.light.w * front);
  return vec4f(mix(color, frame.background, in.across.y), 1.0);
}

fn lit(color: vec3f, light: f32, shine: f32) -> vec3f {
  return color * (0.62 + 0.38 * max(light, 0.0)) + pow(max(shine, 0.0), 40.0) * 0.25;
}

struct NodeVarying {
  @builtin(position) position: vec4f,
  @location(0) across: vec2f,
  @location(1) x: vec3f,
  @location(2) y: vec3f,
  @location(3) p: vec3f,
  @location(4) @interpolate(flat) color: vec3f,
}

// A corner of a vertex, which has radius 1 around (0, 0).
fn nodeCorner(vertex: u32, corner: vec2f) -> NodeVarying {
  let p = toBall(moved(vertices[vertex].xyz));
  let toEye = normalize(frame.eye - p);
  let x = normalize(cross(frame.up, toEye));
  let y = cross(toEye, x);
  let held = nodeHeld(vertex);
  let radius = NODE * select(tubeRadius(p), max(HELD_NODE * tubeRadius(p), 5.0 * frame.density * pixelAt(p)), held);
  let q = p + radius * (x * corner.x + y * corner.y);
  let color = select(frame.foreground, frame.generators[max(vertex, 1u) - 1u].rgb, held);
  return NodeVarying(frame.viewProj * vec4f(q, 1.0), corner, x, y, p, color);
}

// They are polygons, with enough sides to look round. With no soft edges, the GPU can skip those behind
// something else.
override CORNERS: u32 = 8;

@vertex
fn nodeVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> NodeVarying {
  // One strip, going from side to side.
  let turn = f32(select((vi + 1u) / 2u, CORNERS - vi / 2u, (vi & 1u) == 0u) % CORNERS);
  let angle = 2.0 * 3.14159265 * (turn + 0.5) / f32(CORNERS);
  return nodeCorner(visible[ii], vec2f(cos(angle), sin(angle)));
}

fn nodeColor(in: NodeVarying) -> vec3f {
  let z = sqrt(max(1.0 - dot(in.across, in.across), 0.0));
  let toEye = normalize(frame.eye - in.p);
  let normal = normalize(in.x * in.across.x + in.y * in.across.y + toEye * z);
  let light = lightFrom();
  let color = lit(in.color, dot(normal, light), dot(normal, normalize(light + toEye)));
  return fog(color, in.p, 1.0);
}

@fragment
fn nodeFragment(in: NodeVarying) -> @location(0) vec4f {
  return vec4f(nodeColor(in), 1.0);
}

struct AxisVarying {
  @builtin(position) position: vec4f,
  @location(0) color: vec3f,
  @location(1) p: vec3f,
}

struct Axes { colors: array<vec4f, 3> }
@group(1) @binding(0) var<uniform> axes: Axes;

@vertex
fn axisVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) axis: u32) -> AxisVarying {
  var p = vec3f(0.0);
  p[axis] = f32(vi >> 1u);
  var tangent = vec3f(0.0);
  tangent[axis] = 1.0;
  let side = normalize(cross(tangent, frame.eye - p) + 1e-6 * frame.right);
  let q = p + side * (f32(vi & 1u) * 2.0 - 1.0) * 0.5 * frame.density * pixelAt(p);
  var position = frame.viewProj * vec4f(q, 1.0);
  // Set back in depth, so it comes out of the sphere at the origin, which is flat.
  let back = frame.viewProj * vec4f(q + normalize(q - frame.eye) * NODE * frame.tube, 1.0);
  position.z = back.z / back.w * position.w;
  return AxisVarying(position, axes.colors[axis].rgb, p);
}

@fragment
fn axisFragment(in: AxisVarying) -> @location(0) vec4f {
  return vec4f(fog(in.color, in.p, 1.0), 1.0);
}
`,qr={discrete:!0,faces:new ArrayBuffer(0)},Lh=.02;function Br(t){return t.map(e=>Math.log(Math.max(Lh,e<=.04045?e/12.92:((e+.055)/1.055)**2.4)))}const Fi=4,Ur="depth24plus",qi="rgba8unorm",Nn=[[1,1],[2,1],[3,1],[5,1],[9,1],[24,1],[1,3],[2,3],[4,3],[10,3],[3,6],[8,6],[24,6],[24,12]],Gr=32,Bi=[8,32,128],Vr=.5,Dh=60,an=15,Hr=10,ln=12.5,Oh=1.5,Nh=1500,Wr=70,Fn=120,Fh=4,jr=12,Gn=24,Ui=6*Gn,qh=12,Bh=1,Yr=2,Xr=1.7,Uh=64,Gi=8192,Kr=80,Vi=32,Gh=24,Zr=24,Qr=12,Vh=.13,Hh=.2,Jr=20,Wh=384,jh=["steps","points","words","cancellations","grid","letters","outline","openings","cuts"];class ws{camera;handles;onstatus;#e;#t;#n=!0;#o;#s;#a;#r=1;#i;#h={width:0,height:0,density:1};#l;#f;#p;#w;#v;#u;#S;#d;#T;#E;#b;#I;#_;#C;#G;#oe;#Y;#V;#ae;#ee;#c;#te;#H;#m;#X;#A;#g;#y;#L;#R;#D=[];#W;#O;#K;#Z;#Q;#we=new yn(e=>{const n=e.truncated&&this.#We;this.#x===void 0&&this.#De(e,n),n&&this.#me()});#le=[0,1].map(e=>new yn(n=>{n.kind==="tree"?this.#lt(e,n):e===this.#x&&this.#ct(n)}));#x;#J;#M=qr;#j;#N=!1;#P=!1;#be=0;#xe=new yn(e=>this.#dt(e));#k;#B=[qt()];#F=[];#ue;#$=4;#_e=0;#q;#ce;#Se=0;#fe=0;#ne;#Ee;#Ue=0;#de=qt();#Me=!0;#U=1;#ie;#he=1/0;#Ie=!1;#Ge=0;#ke=ln;#ze=1;#Re=0;#Ve=0;#pe=0;#Te=0;#Ae=0;#Pe=!1;#Ce=!1;static async create(e,n){const i=await navigator.gpu?.requestAdapter({powerPreference:"high-performance"});if(!i)throw new Error("This browser or device does not support WebGPU.");const[s,r]=await Promise.all([i.requestDevice(),$f()]);return new ws(s,e,r,Fr[n])}constructor(e,n,i,s){this.#e=e,this.#i=s,this.#ne=s.walkGroups,this.#ie=s.off,this.#s=n,this.#a=n.getContext("webgpu");const r=navigator.gpu.getPreferredCanvasFormat();this.#a.configure({device:e,format:r,alphaMode:"opaque"}),this.camera=new Vf(n,()=>this.invalidate()),this.handles=new ch(n,this.camera,()=>this.#ft,()=>this.invalidate()),this.#t=new it(e,n,this.#a,r,i,s);const a=L=>e.createBuffer({size:4*L,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});this.#l=a(Kr),this.#f=a(Vi),this.#p=a(Vi),this.#w=a(12),this.#v=a(Gh),this.#u=a(Zr),this.#S={back:a(4),front:a(4)},this.#d=e.createBuffer({size:16*(Nn.length+1),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT|GPUBufferUsage.COPY_DST}),this.#T=e.createSampler({minFilter:"linear",magFilter:"linear"});const o=L=>e.createShaderModule({code:Th+L}),l=o(Ih),c=o(Mh),h=o(Ch),u=o(Rh),d=o(Ph),p=o(Ah),g=o(zh),y=(L,...V)=>e.createBindGroupLayout({entries:V.map((j,ke)=>({binding:ke,visibility:L,...j}))}),v={buffer:{type:"uniform"}},m={buffer:{type:"read-only-storage"}},_={buffer:{type:"storage"}},{COMPUTE:b,VERTEX:S,FRAGMENT:E}=GPUShaderStage;this.#E=y(b,v,m,m,_,_,_),this.#_={find:y(b,v,{texture:{}},v,_,{sampler:{}}),use:y(b,m)},this.#c=y(S|E,v,v,m,m,m,{texture:{viewDimension:"2d-array"}},{sampler:{}},m,m);const I=(L,V,j,ke={})=>e.createComputePipeline({layout:e.createPipelineLayout({bindGroupLayouts:j}),compute:{module:L,entryPoint:V,constants:ke}});this.#C=Bi.map((L,V)=>I(c,V===0?"smallest":"larger",[this.#_.find],{SIZE:L})),this.#b=I(l,"cullEdges",[this.#E,this.#_.use]),this.#I=I(l,"cullNodes",[this.#E,this.#_.use]);const k=(L,V,j,ke)=>e.createRenderPipeline({layout:"auto",vertex:{module:L,entryPoint:V},fragment:{module:L,entryPoint:j,targets:Array(ke).fill({format:qi})}});this.#V={exact:k(u,"screenVertex","fragment",2),stored:k(u,"screenVertex","storedFragment",2),density:k(u,"screenVertex","densityFragment",2)},this.#ae=k(u,"cubeVertex","storeFragment",1),this.#ee={walk:e.createComputePipeline({layout:"auto",compute:{module:g,entryPoint:"walk"}}),faces:k(g,"cubeVertex","faceFragment",1)};const x={srcFactor:"one",dstFactor:"one-minus-src-alpha"},R=(L,V,j,{constants:ke,seeThrough:Pt=!1,depthCompare:Jt="less",...ae})=>e.createRenderPipeline({layout:"auto",vertex:{module:L,entryPoint:V,constants:ke},fragment:{module:L,entryPoint:j,constants:ke,targets:[{format:r,blend:Pt?{color:x,alpha:x}:void 0}]},depthStencil:{format:Ur,depthWriteEnabled:!Pt,depthCompare:Jt},multisample:{count:Fi},...ae}),z={topology:"triangle-strip"};this.#G=Nn.map(([L,V])=>R(h,"edgeVertex","edgeFragment",{primitive:z,constants:{SEGMENTS:L,PIECES:V}})),this.#oe=R(h,"nodeVertex","nodeFragment",{primitive:z,constants:{CORNERS:Gr}}),this.#Y=R(h,"axisVertex","axisFragment",{primitive:z}),this.#H=R(d,"screenVertex","fragment",{seeThrough:!0,depthCompare:"always"});const T=e.createPipelineLayout({bindGroupLayouts:[this.#c]}),C=["front","back"];this.#te={lines:R(p,"lineVertex","lineFragment",{layout:T,primitive:z}),faces:C.map(L=>R(p,"faceVertex","faceFragment",{layout:T,seeThrough:!0,primitive:{...z,frontFace:"cw",cullMode:L},constants:{RINGS:Qr}})),symbols:C.map(L=>R(p,"symbolVertex","symbolFragment",{layout:T,seeThrough:!0,primitive:{cullMode:L}})),openings:[1,0].map(L=>R(p,"screenVertex","openingFragment",{layout:T,seeThrough:!0,depthCompare:"always",constants:{FAR:L}}))},this.#W=Qf(e),this.#O=e.createSampler({minFilter:"linear",magFilter:"linear",mipmapFilter:"linear",maxAnisotropy:8}),this.#Z={frame:this.#z(this.#Y,[this.#l]),axes:this.#z(this.#Y.getBindGroupLayout(1),[this.#w])}}get place(){const{forward:e,up:n,height:i}=this.camera;return{ball:{forward:e,up:n,height:i},inside:this.#t.pose,insideSpeed:this.#t.speed}}get insideView(){return this.#t.view}set insideView(e){this.#t.view=e}set place({ball:e,inside:n}){Object.assign(this.camera,e),this.#t.pose=n,this.invalidate()}setInside(e){this.#t.enabled=e,this.camera.enabled=!e,this.#n=!0,e&&this.#g&&!this.#y?.inside&&this.#He(),this.invalidate()}setQuality(e){const n=Fr[e];if(n===this.#i)return;this.#i=n,this.#t.setQuality(n),this.#n=!0;for(const a of this.#F.splice(0))a?.texture.destroy();this.#q?.counts.destroy(),this.#q?.texture.destroy(),this.#q=void 0,this.#ce=void 0,this.#re&&this.#Ke({buffer:this.#K.letters,size:this.#y.letters.byteLength}),this.#Fe(),this.#U=1,this.#ie=n.off,this.#he=1/0,this.#ne=n.walkGroups,this.#ke=ln;const{width:i,height:s,density:r}=this.#h;this.resize(i,s,r),this.#g&&(this.#g={...this.#g,drag:{}},this.#x=void 0,this.#N=this.#P=!1,this.#ve())}#He(){this.#xe.request({kind:"domain",matrices:this.#g.matrices,inside:this.#t.enabled})}setGroup(e){this.handles.gens=e;const n=Yn(e),i=this.#g,s=i&&i.matrices.length===n.length?Math.hypot(...n.map((o,l)=>o-i.matrices[l])):1/0,r=s<=Vr?i.drag:{};this.#g={matrices:n,drag:r},this.#He(),this.#be=performance.now();const a=this.#N;this.#N=!1,this.#P=!1,s>Vr?(this.#x=void 0,this.#M=qr):a&&(this.#x=this.#je),this.#x===void 0?this.#ve():(this.#Ye(a),this.#me())}get#We(){return this.#i.maxVertices>this.#i.firstVertices}get#je(){return this.#x===0?1:0}get#Le(){return this.#J!==void 0||this.#N||this.#P}#ve(){const{matrices:e}=this.#g;this.#we.request({kind:"tree",matrices:e,...this.#M,minSize:this.#i.minEdgeSize,maxVertices:this.#i.firstVertices})}#me(){if(this.#J||!this.#We)return;const{matrices:e}=this.#J=this.#g;this.#j=this.#M,this.#le[this.#je].request({kind:"tree",matrices:e,...this.#M,minSize:this.#i.minEdgeSize,maxVertices:this.#i.maxVertices})}#at(e){const n=this.#M;e.discrete===n.discrete&&Yh(e.faces,n.faces)||(this.#M=e,this.#x===void 0?this.#ve():this.#P=!0)}#Ye(e){this.#le[this.#x].request({kind:"move",matrices:this.#g.matrices,edges:e})}#lt(e,n){const i=this.#J,s=this.#g;if(this.#J=void 0,i.drag!==s.drag){this.#m?.partial&&this.#me();return}const r=n.vertices.byteLength/16>this.#i.firstVertices;i===s?(this.#x=r?e:void 0,this.#De(n,!1,!0),this.#j!==this.#M&&(this.#P=!0)):r?this.#x===void 0?(this.#x=e,this.#Ye(!0),this.#me()):this.#N=!0:(this.#x=void 0,this.#ve())}#ct(e){e.fits?this.#De(e,!1):(this.#x=void 0,this.#ve())}animate(e,n=0){const i=this.#Ee;if(e!==i&&!(e&&i&&ms(e,i))){const s=a=>Xt(br(e,a)),r=e?$r(s(.5))<=Xr?1:2:0;this.#B=[qt(),...Array.from({length:r},(a,o)=>s((o+1)/r))];for(const a of this.#F.splice(1))a?.texture.destroy();this.#$=Yr}this.#Ee=e,this.#Ue=n,this.#de=e?Xt(br(e,n)):qt(),this.invalidate()}setLook(e){const n=this.#k,i=s=>JSON.stringify([s.limitSetColor,s.letters,s.foreground]);(!n||i(n)!==i(e))&&this.#Fe(),this.#k=e,this.handles.shown=e.shown,this.#R=void 0,this.#e.queue.writeBuffer(this.#w,0,new Float32Array(e.axes.flatMap(s=>[...s,1]))),this.#n=!0,this.invalidate()}resize(e,n,i){if(e===0||n===0)return;this.#h={width:e,height:n,density:i};const s=Math.min(1,this.#i.density/i);this.#s.width=Math.round(e*s),this.#s.height=Math.round(n*s),this.#r=i*s,this.#vt(),this.#t.invalidate(),this.invalidate()}invalidate(){this.#Me=!0}frame(e){const n=e-this.#Te;if(this.#Te=e,this.camera.update(n),(this.#N||this.#P)&&performance.now()-this.#be>Dh&&(this.#N=this.#P=!1,this.#me()),!(this.#Ae>1||!this.#k)){if(this.#t.enabled){this.#n&&(this.#n=!1,this.#t.setDomain(this.#y,this.#o,this.#k));const i=this.#t.frame(e,n,this.#k);i&&this.#ge(i.encoder,i.ondone);return}if(this.#Me)this.handles.update(),this.#Me=!1,this.#pe=e,this.#Re=0,this.#re?this.#ye(1,"density"):this.#Be()!==void 0?this.#ye(1,"stored"):this.#ye(this.#U);else if(this.#re&&this.#fe<this.#Oe&&this.#k.limitSetVisibility!=="none"){const i=this.#fe+this.#i.walkGroups*Gi>=this.#Oe;if(e-this.#pe<=Fn||i||this.#Se%4===0)this.#ye(1,"density");else{const s=this.#e.createCommandEncoder();this.#Ze(s,this.#i.walkGroups),this.#ge(s)}}else if((this.#ze<1||this.#Ie&&!this.#Le)&&e-this.#pe>Fn)this.#ze<1&&this.#Re<jr?this.#gt(this.#Re++):this.#ye(1,"ready");else if(this.#qe()!==void 0){const i=this.#e.createCommandEncoder(),s=this.#$;this.#st(i,s),this.#ge(i,r=>this.#ot(r,s))}}}dispose(){this.#Ce=!0,this.camera.dispose(),this.handles.dispose(),this.#t.dispose(),this.#we.dispose();for(const e of this.#le)e.dispose();this.#xe.dispose(),this.#e.destroy()}get#ft(){const e=this.#k?.limitSetVisibility==="full"&&this.#y?.full;return!this.#t.enabled&&!this.#Ee&&!e}get#ht(){const e=this.handles.held;if(!e||!this.#m)return 0;const n=2*e.isometry+ +e.inverse,{generators:i}=this.#m,s=Math.max(i.findIndex(r=>r.label===n),i.findIndex(r=>r.label===n-1&&e.inverse));return e.part==="vertex"?s+1:-(s+1)}#z(e,n){return this.#e.createBindGroup({layout:"getBindGroupLayout"in e?e.getBindGroupLayout(0):e,entries:Object.entries(n).map(([i,s])=>({binding:+i,resource:s}))})}#se(e){return this.#e.createBuffer({size:e,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST})}#Xe(e){const n=this.#se(Math.max(e.byteLength,4*Jr));return this.#e.queue.writeBuffer(n,0,e),n}#De(e,n,i=!1){const s=this.#m,r=e.edges?e.edges.byteLength/8:s.edges,a=e.vertices.byteLength/16;this.#m={edges:r,vertices:a,generators:e.generators,truncated:e.truncated,partial:n},e.edges?(this.#A=void 0,this.#ut(e.vertices,e.edges,r,a)):this.#e.queue.writeBuffer(this.#X.vertices,0,e.vertices),this.#$e(),i?this.#Ie=!0:this.invalidate()}#ut(e,n,i,s){let r=this.#X;if(!r||r.edges.size<8*i||r.vertices.size<16*s){for(const g of r?Object.values(r):[])g.destroy();const[d,p]=[i,s].map(g=>Math.max(16384,Math.ceil(1.5*g)));r=this.#X={vertices:this.#se(16*p),edges:this.#se(8*d),visible:this.#se(4*Nn.length*eo(d)),nodes:this.#se(4*p)}}this.#e.queue.writeBuffer(r.vertices,0,e),this.#e.queue.writeBuffer(r.edges,0,n);const a=this.#l,o={buffer:r.vertices,size:16*s},l={buffer:r.edges,size:8*Math.max(i,1)},{nodes:c,visible:h}=r,u=4*eo(Math.max(i,1));this.#A={cull:this.#z(this.#E,[a,o,l,this.#d,h,c]),draw:[...this.#G.map((d,p)=>this.#z(d,[a,o,l,{buffer:h,offset:p*u,size:u}])),this.#z(this.#oe,{0:a,1:o,3:c})]}}#dt(e){const n=this.#y?.matrices.join()===e.matrices.join();if(this.#y=e,this.#o=this.#g?.drag,this.#n=!0,this.#at({discrete:!e.proof,faces:e.faceWords}),n)return;!e.complete&&!e.proof&&!e.guess&&(this.#U=this.#i.minScale);for(const u of Object.values(this.#K??{}))u.destroy();const i=this.#K=Object.fromEntries(jh.map(u=>[u,this.#Xe(e[u])])),{steps:s,points:r,words:a,cancellations:o,grid:l,letters:c}=i,h=(u,d)=>this.#z(u,{0:this.#l,1:d,2:s,3:r,6:a,7:o,8:l});this.#L=h(this.#V.exact,this.#f),this.#ue=h(this.#ae,this.#p),this.#ce=void 0,this.#re&&this.#Ke({buffer:c,size:e.letters.byteLength}),this.#Fe(),this.#_e=performance.now(),this.#R=void 0,this.#$e(),this.invalidate()}#pt(e,n){const i=new Float32Array(e.outline),s=new Float32Array(e.cuts),r=[],a=[],o=n.domainStyle==="colored"?ha(e):[],l=o.map(({normal:v})=>$(v,1/Math.hypot(...v.slice(0,3)))),c=new Map;let h=[],u=n.domain;for(let v=0;v<i.length;v+=16){const m=[...i.subarray(v+12,v+16)];if(o.length>0&&m.some((b,S)=>b!==h[S])){const b=l.map(E=>Math.hypot(...E.map((I,k)=>I-m[k]))),S=o[b.indexOf(Math.min(...b))];u=S.color,c.set(S,[...i.subarray(v+8,v+11)]),h=m}let _=0;for(let b=0;b<s.length&&!_;b+=4)for(let S=v;S<v+12;S+=4)s[b]*i[S]+s[b+1]*i[S+1]+s[b+2]*i[S+2]>s[b+3]&&(_=1);r.push(...u,_)}const d=Array.from({length:s.length/4},(v,m)=>[...s.subarray(4*m,4*m+4)]);for(const{face:v,middle:m,right:_,up:b,size:S,mirrored:E,shape:I}of Zf(o,c,d)){const k=v.color.map((x,R)=>.4*x+.6*n.foreground[R]);a.push(...m,..._,...b,...k,I,S,+E,0,0)}for(const v of this.#D)v.destroy();this.#D=[r,a].map(v=>this.#Xe(new Float32Array(v)));const{outline:p,openings:g,cuts:y}=this.#K;return this.#R={bindings:this.#z(this.#c,[this.#l,this.#v,p,...this.#D,this.#W.createView({dimension:"2d-array"}),this.#O,g,y]),symbols:a.length/Jr,open:e.unfinished>0},this.#R}get#Oe(){return Uh*this.#i.walkGroups*Gi}get#re(){return!!this.#y&&this.#y.letters.byteLength>0}#Ke(e){const{walk:n,faces:i}=this.#ee;if(!this.#q){const s=this.#se(96*this.#i.densitySize**2),r=this.#Qe(this.#i.densitySize);this.#q={counts:s,texture:r,faces:this.#z(i,{1:this.#u,3:s}),view:this.#Je(this.#V.density,r)}}this.#ce=this.#z(n,{1:this.#u,2:e,3:this.#q.counts})}#Ze(e,n){const{counts:i,texture:s,faces:r}=this.#q,a=this.#k,o=new Float32Array(Zr),l=new Uint32Array(o.buffer);for(let h=0;h<4;h++)o.set(Br(a.letters[h]??a.foreground),4*h);l[16]=this.#i.densitySize,l[17]=this.#Se,this.#fe+=n*Gi,o[18]=this.#fe,l[19]=a.limitSetColor==="generator"?1:0,o.set(a.foreground,20),this.#e.queue.writeBuffer(this.#u,0,o),this.#Se++===0&&e.clearBuffer(i);const c=e.beginComputePass();c.setPipeline(this.#ee.walk),c.setBindGroup(0,this.#ce),c.dispatchWorkgroups(n),c.end();for(let h=0;h<6;h++){const u=e.beginRenderPass({colorAttachments:[{view:to(s,h),loadOp:"clear",storeOp:"store"}]});u.setPipeline(this.#ee.faces),u.setBindGroup(0,r),u.draw(3,1,0,h),u.end()}}#Qe(e){return this.#e.createTexture({size:[e,e,6],format:qi,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT})}#Je(e,n){return this.#z(e,{0:this.#l,1:this.#f,4:n.createView({dimension:"cube"}),5:this.#T})}#$e(){if(!this.#m||!this.#y)return;const{faceCount:e,complete:n,proof:i,imprecise:s,type:r,guess:a,outline:o}=this.#y;this.onstatus?.({edges:this.#m.edges,truncated:this.#m.truncated,faces:e,discrete:n,outlined:o.byteLength>0,proof:i,imprecise:s,type:r,guess:a})}#vt(){const e=this.#Q;for(const n of e?[e.color,e.depth,e.front,e.back]:[])n.destroy();e?.cover.buffer.destroy(),this.#Q=void 0}#Ne(){if(this.#Q)return this.#Q;const{width:e,height:n}=this.#s,i=(l,c,h)=>this.#e.createTexture({size:[e,n],format:l,sampleCount:h,usage:c|GPUTextureUsage.RENDER_ATTACHMENT}),[s,r]=[0,1].map(()=>i(qi,GPUTextureUsage.TEXTURE_BINDING,1)),a=(l,c)=>this.#z(this.#H,[this.#l,l.createView(),this.#T,c]),o=this.#se(4*Bi.reduce((l,c)=>l+Math.ceil(e/c)*Math.ceil(n/c),0));return this.#Q={cover:{buffer:o,find:this.#z(this.#_.find,[this.#l,s.createView(),this.#S.front,o,this.#T]),use:this.#z(this.#_.use,[o])},color:i(navigator.gpu.getPreferredCanvasFormat(),0,Fi),depth:i(Ur,0,Fi),front:s,back:r,sides:{back:a(r,this.#S.back),front:a(s,this.#S.front)}}}#et(e,n,i=this.#i.off,s){const r=this.#e.queue,{width:a,height:o}=this.#s,{right:l,up:c,forward:h,position:u,distance:d,height:p}=this.camera,g=2*Zt/o,y=new Float32Array(Kr),v=(I,k,x)=>y.set(Array.isArray(k)?[...k,x]:[k.x,k.y,k.z,x],I);y.set(Xh(l,c,h,d,a/o,p),0),y.set(Kn(this.#de),16),v(32,u,g),v(36,l,p*(2+p)),v(40,c,this.#r),v(44,h,d),v(48,e.background,.7),v(52,e.foreground,.013),y.set([a,o,i,this.#ht],56),this.#m?.generators.forEach((I,k)=>v(60+4*k,e.generators[I.label]??e.foreground,e.shown[I.label>>1]?I.length:-1)),y[76]=e.shown.every(I=>I)?8:e.shown.some(I=>I)?1<<e.shown.indexOf(!0):4,r.writeBuffer(this.#l,0,y);const m=this.#y;if(!m)return;const _=ye(this.#de,this.#tt);if(this.#nt(this.#f,e,m,s===void 0?_:ye(this.#de,Qe(this.#B[s])),n),e.domainStyle!=="none"){const I=e.domainStyle==="colored",k=I?e.foreground.map(x=>.6*x+.2):e.domain;r.writeBuffer(this.#v,0,new Float32Array([...Kn(_),...k,I?Hh:Vh,...jf,m.unfinished]))}const b=e.limitSetVisibility==="partial"||this.handles.dragging&&(m.full||this.#re),[S,E]=b?m.full?[.5,.15]:[.6,.4]:[1,1];r.writeBuffer(this.#S.back,0,new Float32Array([S,0,n])),r.writeBuffer(this.#S.front,0,new Float32Array([E,1,n]))}get#tt(){return zn(this.#y.base)}#nt(e,n,i,s,r){const a=new Float32Array(Vi),o=new Uint32Array(a.buffer);a.set(gs(Qe(s)),0);for(let c=0;c<4;c++)a.set(Br(n.letters[c]??n.foreground),8+4*c);const l=i.points.byteLength/16;o[24]=i.steps.byteLength/64,o[25]=i.faceCount,o[26]=n.limitSetVisibility==="none"?0:this.#re?1:l,o[27]=n.limitSetColor==="generator"?1:0,a[28]=r,a[29]=l<=2?3:1,o[30]=i.full?1:0,o[31]=i.complete||i.guess?96:24,this.#e.queue.writeBuffer(e,0,a)}get#mt(){const{width:e,height:n}=this.#s;return Math.min(this.#i.storeSize,256*Math.ceil(Math.min(e,n)/256))}#Fe(){for(const e of this.#F)e&&(e.strips=0);this.#Se=0,this.#fe=0}get#it(){return this.#U<1||this.#Ge>an}#qe(){if(!this.#it||this.#re||!this.#ue||this.#k.limitSetVisibility==="none"||performance.now()-this.#_e<=Fn)return;const e=this.#B.map((i,s)=>this.#F[s]?.strips??0),n=[...e.keys()].filter(i=>e[i]<Ui);return n.find(i=>e[i]>0)??n.find(i=>i>=this.#Ue*(this.#B.length-1))??n[0]}#Be(){if(!this.#it)return;const e=[...this.#B.keys()].filter(l=>this.#F[l]?.strips===Ui),n=this.#B.map(l=>$r(ye(this.#de,Qe(l)))),i=e.sort((l,c)=>n[l]-n[c])[0];if(i===void 0)return;const s=2*Zt/this.#s.height*this.camera.height,r=e.length<this.#B.length||n[i]<=Xr?1:n[i],{minScale:a}=this.#i,o=this.#U>a?this.#U:a/2;return s*this.#F[i].texture.width/2/r>=o?i:void 0}#st(e,n){const i=this.#qe(),s=this.#mt;let r=this.#F[i];if(r?.texture.width!==s){r?.texture.destroy();const o=this.#Qe(s),l=this.#Je(this.#V.stored,o);r=this.#F[i]={texture:o,view:l,strips:0}}r.strips===0&&this.#nt(this.#p,this.#k,this.#y,ye(this.#B[i],this.#tt),1);const a=Math.min(r.strips+n,Ui);for(;r.strips<a;r.strips++){const o=Math.floor(r.strips/Gn),l=r.strips%Gn,[c,h]=[l,l+1].map(d=>Math.round(s*d/Gn)),u=e.beginRenderPass({colorAttachments:[{view:to(r.texture,o),loadOp:l===0?"clear":"load",storeOp:"store"}]});u.setScissorRect(0,c,s,h-c),u.setPipeline(this.#ae),u.setBindGroup(0,this.#ue),u.draw(3,1,0,o),u.end()}}#rt(e,n,i="exact",s){const{front:r,back:a}=this.#Ne(),o=e.beginRenderPass({colorAttachments:[r,a].map(l=>({view:l.createView(),loadOp:s===void 0?"clear":"load",storeOp:"store"}))});if(this.#L&&this.#k.limitSetVisibility!=="none"){const[l,c]=[r.width,r.height].map(u=>Math.ceil(u*n));if(o.setViewport(0,0,l,c,0,1),s!==void 0){const[u,d]=[s,s+1].map(p=>Math.round(c*p/jr));o.setScissorRect(0,u,l,d-u)}const h={exact:this.#L,stored:this.#F[this.#Be()??0]?.view,density:this.#q?.view}[i];o.setPipeline(this.#V[i]),o.setBindGroup(0,h),o.draw(3)}o.end()}#gt(e){e===0&&this.#et(this.#k,1);const n=this.#e.createCommandEncoder();this.#rt(n,1,"exact",e),this.#ge(n)}#ge(e,n){const i=performance.now();this.#e.queue.submit([e.finish()]),this.#Ae++,this.#yt(),this.#e.queue.onSubmittedWorkDone().then(()=>{this.#Ae--;const s=performance.now(),r=s-Math.max(i,this.#Ve);this.#Ve=s,this.#Ce||n?.(r)})}#yt(){if(this.#Pe)return;this.#Pe=!0;const e=setInterval(()=>{if(this.#Ae>0&&!this.#Ce)return this.#e.queue.submit([]);clearInterval(e),this.#Pe=!1},Fh)}#ye(e,n="exact"){const i=this.#k,s=this.#Ne();this.#ze=n==="stored"?0:e;const r=n==="ready"||this.#Te-this.#pe>Fn,a=r&&!this.#Le?this.#i.off:this.#ie;this.#et(i,e,a,n==="stored"?this.#Be():void 0);const o=this.#e.createCommandEncoder(),l=this.#m?.edges??0,c=r&&!this.#Le?l:Math.min(l,this.#he);this.#Ie=c<l||a>this.#i.off;const h=this.#pe===this.#Te;let u=0;n==="density"&&this.#fe<this.#Oe&&i.limitSetVisibility!=="none"&&(u=h?this.#ne:this.#i.walkGroups,this.#Ze(o,u)),n!=="ready"&&this.#rt(o,e,n),this.#wt(o,c);let d=0;(n==="stored"||n==="exact"&&this.#i.storeMoving)&&this.#qe()!==void 0&&(d=n==="stored"?this.#$:this.#Ee?Yr:Bh,this.#st(o,d));const[p,g,y]=i.background,v=o.beginRenderPass({colorAttachments:[{view:s.color.createView(),resolveTarget:this.#a.getCurrentTexture().createView(),clearValue:{r:p,g,b:y,a:1},loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:s.depth.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}});if(v.setPipeline(this.#H),v.setBindGroup(0,s.sides.back),v.draw(3),v.setPipeline(this.#Y),v.setBindGroup(0,this.#Z.frame),v.setBindGroup(1,this.#Z.axes),v.draw(4,3),this.#A)for(const[m,_]of[...this.#G,this.#oe].entries())v.setPipeline(_),v.setBindGroup(0,this.#A.draw[m]),v.drawIndirect(this.#d,16*m);i.domainStyle!=="none"&&this.#bt(v,i),v.setPipeline(this.#H),v.setBindGroup(0,s.sides.front),v.draw(3),v.end(),this.#ge(o,m=>{if(n==="stored"&&d>0)return this.#ot(m,d);const _=this.#m?.edges===l&&c===Math.min(l,this.#he)&&a===this.#ie&&(u===0||u===this.#ne);n!=="ready"&&_&&(n!=="exact"||e===this.#U)&&this.#xt(m,c,l,n==="exact",u)})}#wt(e,n){if(!this.#m||!this.#A)return;const{cover:i}=this.#Ne(),s=[...Nn.map(([l,c])=>c*(2*l+(c===1?2:4))),Gr].flatMap(l=>[l,0,0,0]);this.#e.queue.writeBuffer(this.#d,0,new Uint32Array(s));const r=e.beginComputePass();r.setBindGroup(0,i.find);for(const[l,c]of this.#C.entries()){r.setPipeline(c);const[h,u]=[this.#s.width,this.#s.height].map(d=>Math.ceil(Math.ceil(d/Bi[l])/8));r.dispatchWorkgroups(h,u)}r.setBindGroup(0,this.#A.cull),r.setBindGroup(1,i.use),n>0&&(r.setPipeline(this.#b),r.dispatchWorkgroups(Math.ceil(n/64)));const{edges:a,vertices:o}=this.#m;r.setPipeline(this.#I),r.dispatchWorkgroups(Math.ceil(o*(a>0?n/a:1)/64)),r.end()}#bt(e,n){const i=(this.#y?.outline.byteLength??0)/64;if(!this.#y||i===0)return;const{bindings:s,symbols:r,open:a}=this.#R??this.#pt(this.#y,n),{lines:o,faces:l,symbols:c,openings:h}=this.#te,u=(d,p,g=1)=>{e.setPipeline(d),e.draw(p,g)};e.setBindGroup(0,s),a&&u(h[0],3),u(o,4,i);for(const d of[0,1])u(l[d],2*(Qr+1),i),r>0&&u(c[d],Wh,r);a&&u(h[1],3)}#ot(e,n){n===this.#$&&(e>an?this.#$=Math.max(1,Math.floor(n*ln/e)):e<Hr&&(this.#$=Math.min(qh,n+1)))}#xt(e,n,i,s,r){s&&(this.#Ge=e);const a=this.#ke=.85*this.#ke+.15*e,{minScale:o,walkGroups:l,minWalkGroups:c,minEdges:h}=this.#i;let[u,d,p,g]=[this.#U,this.#ie,this.#he,this.#ne];if(e>an*1.5||a>an){const y=e>1.5*an?ln/e:.64,v=Oh*Math.max(1,this.#s.height/Nh);r>c?g=Math.max(c,Math.floor(r*y)):d<v&&n>h?d=Math.min(v,d/y):s&&u>o?u=Math.max(o,u*Math.sqrt(y)):a>Wr&&n>h&&(p=Math.max(h,Math.floor(n*Wr/2/a)))}else n<i?p=Math.ceil(n*1.25):a<Hr&&(s&&u<1?u=Math.min(1,u*1.25):d>this.#i.off?d=Math.max(this.#i.off,d/1.25):r>0&&g<l&&(g=Math.min(l,Math.ceil(g*1.25))));u===this.#U&&d===this.#ie&&p===this.#he&&g===this.#ne||(this.#U=u,this.#ie=d,this.#he=p,this.#ne=g,this.#ke=ln)}}function $r(t){const e=Math.max(1,t.reduce((n,i)=>n+qe(i),0)/2);return e+Math.sqrt(e*e-1)}function eo(t){return 64*Math.ceil(t/64)}function Yh(t,e){const[n,i]=[new Uint8Array(t),new Uint8Array(e)];return n.length===i.length&&n.every((s,r)=>s===i[r])}function to(t,e){return t.createView({dimension:"2d",baseArrayLayer:e,arrayLayerCount:1})}function Xh(t,e,n,i,s,r){const a=.5*r,o=i+1.1,l=o/(o-a),[c,h]=[1/(Zt*s),1/Zt];return[...["x","y","z"].flatMap(u=>[c*t[u],h*e[u],l*n[u],n[u]]),0,0,l*(i-a),i]}const no=document.createElement("canvas").getContext("2d");function Ot(t){no.fillStyle=t;const e=no.fillStyle;return[1,3,5].map(n=>parseInt(e.slice(n,n+2),16)/255)}var Kh=K('<p class="svelte-18ap32o"> </p>'),Zh=K('<div class="tree svelte-18ap32o"><canvas tabindex="-1" class="svelte-18ap32o"></canvas> <!> <!></div>');function Qh(t,e){It(e,!0);let n=oi(e,"inside",3,!1),i,s=O(void 0),r=O(void 0);const a=()=>f(s)?.place,o=()=>f(s)?.insideView,l=y=>{f(s)&&(f(s).place=y)};X(()=>f(s)?.setQuality(e.quality)),X(()=>f(s)?.setGroup(e.gens)),X(()=>f(s)?.setInside(n())),X(()=>{const y=Gt();f(s)?.setLook({background:Ot(y.ui.background),foreground:Ot(y.canvas.foreground),axes:y.canvas.axisColors.map(Ot),generators:e.rawColors.flat().map(Ot),letters:e.letterColors.flat().map(Ot),shown:e.shown,limitSetColor:e.limitSetColor,limitSetVisibility:e.limitSetVisibility,domain:Ot(y.canvas.domainColor),domainStyle:e.domainStyle})}),$o(()=>{let y,v=0,m,_;function b(I){if(y=requestAnimationFrame(b),!f(s))return;e.animateIso?(v=m===void 0?0:(v+(I-m)/4e3)%1,m=I,f(s).animate(e.animateIso,v)):m!==void 0&&(m=void 0,f(s).animate(void 0)),f(s).frame(I);const k=f(s).place.inside;n()&&k!==_&&e.onmoved?.(),_=k}const S=new ResizeObserver(([I])=>{const k=window.devicePixelRatio,x=I.devicePixelContentBoxSize?.[0],R=x?.inlineSize??Math.round(I.contentRect.width*k),z=x?.blockSize??Math.round(I.contentRect.height*k);f(s)?.resize(R,z,k)});let E=!1;return ws.create(i,e.quality).then(I=>{if(E)return I.dispose();I.onstatus=k=>e.onstatus?.(k),I.handles.onchange=k=>e.ongens?.(k),I.handles.ondone=k=>e.ondragged?.(k),e.insideView&&(I.insideView=e.insideView),A(s,I),S.observe(i),y=requestAnimationFrame(b)},I=>A(r,I.message,!0)),()=>{E=!0,cancelAnimationFrame(y),S.disconnect(),f(s)?.dispose()}});var c={getPlace:a,getInsideView:o,setPlace:l},h=Zh(),u=P(h);Ut(u,y=>i=y,()=>i);var d=N(u,2);Pc(d,()=>e.children??so);var p=N(d,2);{var g=y=>{var v=Kh(),m=P(v);le(()=>se(m,f(r))),W(y,v)};st(p,y=>{f(r)&&y(g)})}return W(t,h),zt(c)}const Zn=[{m:"a",show:"showa"},{m:"b",show:"showb"}],Jh=["generator","plain"],$h=["partial","full","none"],eu=["none","plain","colored"];function da(t,e){if(!t)return;const n=t.split(" ").map(Number);return n.length===e&&n.every(Number.isFinite)?n:void 0}function tu(t){const e=da(t,8);return e&&zn(e)}function Hi(t,e,n=e[0]){return e.find(i=>i===t)??n}function nu(t){const e=new URLSearchParams(window.location.search),n=[qt(),qt()],i=e.has("a"),s=[!i,!i];for(let a=0;a<2;a++){const o=tu(e.get(Zn[a].m));o&&(n[a]=o,s[a]=e.get(Zn[a].show)==="1")}const r=da(e.get("camera"),7);return{matrices:n,showIso:s,limitSetColor:Hi(e.get("color"),Jh),limitSetVisibility:Hi(e.get("limit"),$h,t),domainStyle:Hi(e.get("domain"),eu),inside:e.get("view")==="inside",insideView:r?.slice(3).some(a=>a!==0)?r:void 0}}function iu(t){const e=new URLSearchParams;for(let i=0;i<2;i++)e.append(Zn[i].m,gs(t.matrices[i]).join(" ")),e.append(Zn[i].show,t.showIso[i]?"1":"0");t.inside?(e.append("view","inside"),t.insideView&&e.append("camera",t.insideView.map(i=>+i.toFixed(6)).join(" "))):(e.append("color",t.limitSetColor),e.append("limit",t.limitSetVisibility),e.append("domain",t.domainStyle));const n=new URL(window.location.href);return`${n.origin}${n.pathname}?${e}`}const cn=Math.sqrt(3)/2;function je(t,e){return{name:t,matrices:e}}function su(){const t=Math.PI/5,e=1/(2*Math.tan(t)),n=Math.sqrt(.75-e*e),i=[w(Math.cos(t),Math.sin(t)),w(0),w(0),w(Math.cos(t),-Math.sin(t))],s=[w(.5,e),w(n),w(-n),w(.5,-e)],r=.19793977394217,a=Math.sqrt(1+r*r),o=Math.exp(1/2),l=[w(0,r/a),w(-1/a),w(1/a),w(0,-r/a)],c=ye(ye(l,[w(1/o),w(0),w(0),w(o)]),Qe(l)),h=d=>+d.toFixed(12)+0,u=d=>ye(ye(c,d),Qe(c)).map(p=>w(h(p.re),h(p.im)));return[u(i),u(s)]}const Wi=[je("Schottky group",[[w(1.6),w(1.95),w(.8),w(1.6)],[w(0,1.6),w(-4.45),w(.8),w(0,1.6)]]),je("Sanov subgroup",[[w(1),w(2),w(0),w(1)],[w(1),w(0),w(2),w(1)]]),je("Punctured torus group",[[w(1),w(1),w(1),w(2)],[w(1),w(-1),w(-1),w(2)]]),je("Apollonian gasket",[[w(1),w(0),w(0,-2),w(1)],[w(1,-1),w(1),w(1),w(1,1)]]),je("Figure-eight knot group",[[w(1),w(1),w(0),w(1)],[w(1),w(0),w(.5,-cn),w(1)]]),je("Figure-eight knot fibre",[[w(.5,cn),w(1),w(-.5,cn),w(1)],[w(1),w(1),w(-.5,cn),w(.5,cn)]]),je("Singly degenerate group",[[w(1.6168866453,-.7056734968),w(0,-1),w(0,-1),w(0)],[w(1),w(2),w(0),w(1)]]),je("Parabolic ℤ²",[[w(1),w(1),w(0),w(1)],[w(1),w(0,1),w(0),w(1)]]),je("Icosahedral group",su())],ru=5e3,ou=480,au=100,lu=400;function cu(t,e,n){const i=()=>xn(t());let s=O([]),r=O([]),a=O(i());const o=G(()=>!mn(t(),f(a)));let l=O(!1),c=O(void 0),h=0,u=!1;const d=G(()=>f(c)!==void 0&&!f(c).paused),p=G(()=>{if(f(c)||f(o))return;const[T,C]=[f(s).at(-1),f(r).at(-1)],L=T?.path&&{step:{...T,path:T.path},way:-1},V=C?.path&&{step:{...C,path:C.path},way:1};return f(l)?V??L:L??V}),g=aa(T=>{if(!f(c))return g.stop();if(f(o))return S();const{step:C,way:L}=f(c),V=C.path.length-1;h=Math.min(Math.max(h+L*ou*Math.min(T,au)/ru,0),V),y(C.path[Math.round(h)]),h===(L===1?V:0)&&b(L)});function y(T){e(T),A(a,T.matrices)}function v(T){T===1?A(r,f(r).slice(0,-1)):A(s,f(s).slice(0,-1))}function m(T,C){A(l,C===-1),C===1?A(s,[...f(s),T]):A(r,[...f(r),T])}function _(T){A(s,[...f(s),T]),A(r,[])}function b(T){if(!f(c))return;const{step:C}=f(c);g.stop(),A(c,void 0),m(C,T)}function S(){if(!f(c))return;const{step:{before:T,path:C}}=f(c);g.stop(),A(c,void 0);const L=Math.round(h);A(r,[]),L>0&&_({before:T,after:C[L],path:C.slice(0,L+1)})}function E(){if(f(d)||!f(o))return;S();const T=i();_({before:{matrices:f(a)},after:{matrices:T}}),A(a,T)}function I(T){S(),E(),_(T),y(T.after)}function k(T,C){h=C===1?0:T.path.length-1,A(c,{step:T,way:C,paused:!1}),g.start()}function x(T){S(),E(),A(r,[]),k({before:T[0],after:T[T.length-1],path:T},1)}function R(){if(f(c))f(c).paused?g.start():g.stop(),A(c,{...f(c),paused:!f(c).paused});else if(f(p)){const{step:T,way:C}=f(p);v(C),k(T,C)}}function z(T){E();const C=f(c)?.step??f(T===1?r:s).at(-1);C&&(f(c)?b(T):(v(T),m(C,T)),y(T===1?C.after:C.before))}return X(()=>{if(f(d)||!f(o))return;i();let T;const C=()=>{T=setTimeout(()=>u||n()?C():E(),lu)};return C(),()=>clearTimeout(T)}),X(()=>{const T=new AbortController,C={capture:!0,signal:T.signal};addEventListener("pointerdown",()=>u=!0,C);for(const L of["pointerup","pointercancel","blur"])addEventListener(L,()=>u=!1,C);return()=>T.abort()}),{change:I,follow:x,undo:()=>z(-1),redo:()=>z(1),toggle:R,settle:E,get running(){return f(d)},get control(){return f(c)?f(c).paused?"resume":"pause":f(p)&&(f(p).way===1?"play":"reverse")},get canUndo(){return f(c)!==void 0||f(o)||f(s).length>0},get canRedo(){return!f(o)&&(f(c)!==void 0||f(r).length>0)}}}const fu={pinch:"No tubes to pinch",simplify:"Already as short as possible",drop:"Can’t get to one from here"};function hu(t,e){let n,i=O(void 0),s=O(void 0);function r(a){f(i)||(n??=new yn(({action:o,matrices:l,path:c})=>{if(!f(i)||o!==f(i).action||!mn(_r(l),f(i).gens))return;const{gens:h}=f(i);if(A(i,void 0),!mn(h,t()))return;const u=_r(c),d=h.length;u.length===0?A(s,{gens:h,message:fu[o]}):e(Array.from({length:u.length/d},(p,g)=>u.slice(d*g,d*(g+1))))}),A(i,{action:a,gens:xn(t())}),A(s,void 0),n.request({kind:"action",action:a,matrices:Yn(f(i).gens)}))}return X(()=>()=>n?.dispose()),{start:r,stop(){A(i,void 0)},get finding(){return f(i)!==void 0},get message(){return f(i)?"Finding a path…":f(s)&&mn(f(s).gens,t())?f(s).message:void 0}}}var uu=K(" <br/>",1),du=K("Matrix entries too large to tell<br/> if the group is discrete",1),pu=K("Unknown (may not be discrete,<br/> and the picture may be wrong)",1),vu=K('<dt class="svelte-1n46o8q"> </dt><dd class="svelte-1n46o8q"> </dd>',1),mu=K('<details><summary class="svelte-1n46o8q">Details</summary> <dl class="svelte-1n46o8q"></dl></details>'),gu=K('<div class="status svelte-1n46o8q"><!> <!> <!></div>'),yu=K('<div class="missing svelte-1n46o8q"> </div>'),wu=K("<!> <!>",1),bu=K('<div class="sidebar-row svelte-1n46o8q"><input type="checkbox" class="svelte-1n46o8q"/> <label> </label> <!></div>'),xu=K("<option> </option>"),_u=K("<option> </option>"),Su=K("<button> </button>"),Eu=K("<option> </option>"),ku=K('<main class="svelte-1n46o8q"><div class="render-container svelte-1n46o8q"><!></div> <div class="sidebar svelte-1n46o8q"><div class="sidebar-row svelte-1n46o8q"><button>Undo</button> <button>Redo</button> <button class="control svelte-1n46o8q"><svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" class="svelte-1n46o8q"><path></path></svg></button></div> <!> <div class="sidebar-row svelte-1n46o8q"><div class="row-center svelte-1n46o8q"><div class="entry-actions svelte-1n46o8q"><!></div> <!></div></div> <div class="sidebar-row svelte-1n46o8q"><label for="example">Example</label> <select id="example"><option disabled="">Choose an example</option><!></select></div> <div class="actions svelte-1n46o8q"><div class="sidebar-row svelte-1n46o8q"><label for="action">Action</label> <select id="action"><option disabled="" hidden="">Choose an action</option><!></select></div> <div class="info svelte-1n46o8q" role="status"> </div></div> <div class="view svelte-1n46o8q"><div class="tabs svelte-1n46o8q" role="tablist" aria-label="View"><button id="tab-outside" role="tab" aria-controls="view-outside" class="svelte-1n46o8q">Outside</button> <button id="tab-inside" role="tab" aria-controls="view-inside" class="svelte-1n46o8q">Inside</button></div> <div class="view-options svelte-1n46o8q"><div id="view-outside" role="tabpanel" aria-labelledby="tab-outside"><div class="sidebar-row svelte-1n46o8q"><label class="field svelte-1n46o8q">Limit set colour <select><option>Plain</option><option>By generator</option></select></label> <label class="field svelte-1n46o8q">Limit set visibility <select><option>None</option><option>Partial</option><option>Full</option></select></label></div> <div class="sidebar-row svelte-1n46o8q"><label for="domain"> </label> <select id="domain"><option>None</option><option>Plain</option><option>Coloured</option></select></div> <div class="sidebar-row svelte-1n46o8q"></div></div> <div id="view-inside" role="tabpanel" aria-labelledby="tab-inside"><dl class="controls svelte-1n46o8q"><dt class="svelte-1n46o8q">Look</dt><dd class="svelte-1n46o8q">Drag</dd> <dt class="svelte-1n46o8q">Move</dt><dd class="svelte-1n46o8q">Scroll, pinch, WASD or arrows</dd> <dt class="svelte-1n46o8q">Up, down</dt><dd class="svelte-1n46o8q">E, Q</dd> <dt class="svelte-1n46o8q">Reset</dt><dd class="svelte-1n46o8q">R</dd></dl></div></div></div> <div class="sidebar-row svelte-1n46o8q"><button> </button></div> <div class="sidebar-row svelte-1n46o8q"><label for="theme">Theme</label> <select id="theme"></select> <label for="quality">Quality</label> <select id="quality"><option>High</option><option>Low</option></select></div> <div class="sidebar-row svelte-1n46o8q"><a href="https://github.com/ariymarkowitz/H3-Visualiser" class="github svelte-1n46o8q" draggable="false" target="_blank" rel="noopener noreferrer"><img alt="" width="16" height="16" draggable="false"/> View source on GitHub</a></div></div></main>');function Tu(t,e){It(e,!0);let n=O(te(Tn[0].name));X(()=>wf(f(n)));const i=kh();let s=O(te(i?"low":"high"));const r=nu(i?"none":"partial");let a=O(te(r.matrices)),o=O(te(r.showIso)),l=G(()=>[0,1].filter(M=>!$c(f(a)[M]))),c=G(()=>f(l).map(M=>f(a)[M])),h=G(()=>f(l).map(M=>f(o)[M])),u=G(()=>f(l).map(M=>Gt().canvas.isometryColors[M])),d=G(()=>f(l).map(M=>Gt().canvas.limitSetColors[M])),p=O(te(r.limitSetColor)),g=O(te(r.limitSetVisibility)),y=O(te(r.domainStyle)),v=O(te(r.inside)),m=O(void 0);const[_,b]=["looks like part of the sphere","looks like the whole sphere"],S={finite:[],singly:[["Degenerate ends","1"],["Limit set",_]],doubly:[["Degenerate ends","2"],["Limit set",b]],"one end":[["Degenerate ends","1"],["Limit set",b]],full:[["Limit set",b]],part:[["Limit set",_]],infinite:[]},E={jorgensen:"breaks Jørgensen’s inequality",rotation:"has a rotation of infinite order",translations:"has translations with no common divisor","fixed point":"has arbitrarily short translations"};let I=O(!1),k=G(()=>f(m)?f(m).proof?[["Reason",E[f(m).proof]]]:f(m).discrete?[...f(m).type?.details??[],["Dirichlet domain",f(m).faces>0?`${f(m).faces} faces`:"whole ball"]]:[...f(m).guess?S[f(m).guess]:[],["Dirichlet domain",f(m).outlined?`unfinished at ${f(m).faces} faces`:"none found"]]:[]),x=O(void 0),R=G(()=>f(x)&&f(a)[f(x).id][f(x).elt]);function z(M){f(x)&&(f(a)[f(x).id][f(x).elt]=M)}let T=O(void 0),C=G(()=>f(T)!==void 0&&f(T)===L());function L(){return iu({matrices:f(a),showIso:f(o),limitSetColor:f(p),limitSetVisibility:f(g),domainStyle:f(y),inside:f(v),insideView:f(hi)?.getInsideView()})}function V(){const M=L();navigator.clipboard.writeText(M).then(()=>A(T,M,!0))}let j=O(void 0),ke=G(()=>f(j)===void 0?void 0:f(a)[f(j)]);function Pt(M){A(j,f(j)===M?void 0:M,!0)}function Jt(M){f(l).forEach((D,U)=>f(a)[D]=M[U])}const ae=cu(()=>f(a),M=>{A(a,[M.matrices[0],M.matrices[1]],!0),A(o,M.showIso?[...M.showIso]:f(o),!0)},()=>!!document.activeElement?.closest(".matrix-input")),Rn=hu(()=>f(c),M=>{const[D,U]=[xn(f(a)),f(l)];ae.follow(M.map(J=>({matrices:D.map((fe,Te)=>U.includes(Te)?J[U.indexOf(Te)]:fe)})))}),et=Df(()=>f(x)&&{matrices:f(a),...f(x)},M=>ae.follow(M.map(D=>({matrices:D})))),Ct=G(()=>Rn.finding||et.moving),bs=G(()=>f(Ct)||ae.running);let pa=G(()=>[{action:"pinch",name:"Pinch tubes to cusps",enabled:!!f(m)?.discrete},{action:"drop",name:"Drop to geometrically infinite",enabled:!!f(m)?.discrete&&f(c).length===2},{action:"simplify",name:"Simplify generators",enabled:!!f(m)&&!f(m).proof&&f(c).length===2}]);function xs(){Rn.stop(),et.cancel()}function va(M){const D=M.value;M.value="",A(j,void 0),Rn.start(D)}function _s(){A(j,void 0),f(Ct)?xs():ae.undo()}function Ss(){A(j,void 0),f(Ct)||ae.redo()}function ma(){A(j,void 0),ae.toggle()}const ga={pause:{label:"Pause",icon:"M3 2h3v10h-3zM8 2h3v10h-3z"},resume:{label:"Resume",icon:"M3 1.5l9 5.5l-9 5.5z"},play:{label:"Play",icon:"M3 1.5l9 5.5l-9 5.5z"},reverse:{label:"Play in reverse",icon:"M11 1.5l-9 5.5l9 5.5z"}},ci=G(()=>ga[ae.control??"play"]);function ya(M){if(!(M.metaKey||M.ctrlKey)||M.altKey||M.target instanceof HTMLInputElement&&M.target.type!=="checkbox")return;const D=M.key.toLowerCase();D!=="z"&&D!=="y"||(M.preventDefault(),D==="y"||M.shiftKey?Ss():_s())}const wa=G(()=>{if(!f(x))return[];const{id:M,elt:D}=f(x);return[et.on?{name:"Hide plot",act:et.hide}:{name:"Plot where it isn’t discrete",act:et.start},{name:"Move to boundary",act:()=>{A(j,void 0),et.move(!!f(m)?.guess&&f(m).guess!=="finite")}},{name:"Make determinant 1",act:()=>Es(M,D)}]});let fi=G(()=>Wi.find(M=>mn(M.matrices,f(a)))?.name??"");function ba(M){const D=Wi.find(J=>J.name===M);if(!D)return;xs();const U=xn({matrices:f(a),showIso:f(o)});ae.change({before:U,after:{matrices:structuredClone(D.matrices),showIso:[!0,!0]}})}function Es(M,D){const U=ef(f(a)[M],D);U&&(ae.settle(),f(a)[M][D]=U,ae.settle())}let hi=O(void 0);var ks=ku();jo("keydown",Wn,ya);var Ts=P(ks),xa=P(Ts);Ut(Qh(xa,{get gens(){return f(c)},get rawColors(){return f(u)},get letterColors(){return f(d)},get shown(){return f(h)},get limitSetColor(){return f(p)},get limitSetVisibility(){return f(g)},get domainStyle(){return f(y)},get animateIso(){return f(ke)},get quality(){return f(s)},get inside(){return f(v)},get insideView(){return r.insideView},onmoved:()=>A(T,void 0),onstatus:M=>A(m,M,!0),ongens:Jt,get ondragged(){return ae.settle},children:(M,D)=>{var U=wu(),J=Ai(U);{var fe=pe=>{var Pe=gu(),Dt=P(Pe);{var Ua=Y=>{var ie=uu(),ki=Ai(ie);le(ht=>se(ki,`${ht??""} edges${f(m).truncated?" (limit reached)":""}`),[()=>f(m).edges.toLocaleString()]),W(Y,ie)};st(Dt,Y=>{f(v)||Y(Ua)})}var tr=N(Dt,2);{var Ga=Y=>{var ie=Mi();le(()=>se(ie,f(m).type?.name??"Discrete")),W(Y,ie)},Va=Y=>{var ie=Mi("Not discrete");W(Y,ie)},Ha=Y=>{var ie=du();W(Y,ie)},Wa=Y=>{var ie=Mi();le(()=>se(ie,`Looks geometrically ${f(m).guess==="finite"?"finite":"infinite"}`)),W(Y,ie)},ja=Y=>{var ie=pu();W(Y,ie)};st(tr,Y=>{f(m).discrete?Y(Ga):f(m).proof?Y(Va,1):f(m).imprecise?Y(Ha,2):f(m).guess?Y(Wa,3):Y(ja,-1)})}var Ya=N(tr,2);{var Xa=Y=>{var ie=mu(),ki=N(P(ie),2);nt(ki,21,()=>f(k),([ht,nr])=>ht,(ht,nr)=>{var ir=G(()=>ol(f(nr),2));let Ka=()=>f(ir)[0],Za=()=>f(ir)[1];var sr=vu(),rr=Ai(sr),Qa=P(rr),Ja=N(rr),$a=P(Ja);le(()=>{se(Qa,Ka()),se($a,Za())}),W(ht,sr)}),jc("open","toggle",ie,ht=>A(I,ht),()=>f(I)),W(Y,ie)};st(Ya,Y=>{f(k).length>0&&Y(Xa)})}W(pe,Pe)};st(J,pe=>{f(m)&&f(c).length>0&&pe(fe)})}var Te=N(J,2);{var tn=pe=>{var Pe=yu(),Dt=P(Pe);le(()=>se(Dt,f(m).proof?"This group isn’t discrete, so it has no quotient to go inside.":"The inside view needs a Dirichlet domain, and none was found.")),W(pe,Pe)};st(Te,pe=>{f(v)&&f(m)&&!(f(m).discrete||f(m).outlined)&&pe(tn)})}W(M,U)},$$slots:{default:!0}}),M=>A(hi,M,!0),()=>f(hi));var _a=N(Ts,2),As=P(_a),ui=P(As),di=N(ui,2),$t=N(di,2),Sa=P($t),Ea=P(Sa),Ms=N(As,2);nt(Ms,16,()=>[0,1],hn,(M,D)=>{var U=bu(),J=P(U),fe=N(J,2),Te=P(fe),tn=N(fe,2);{let pe=G(()=>f(x)?.id===D?f(x).elt:void 0);ff(tn,{get selected(){return f(pe)},onfocus:Pe=>A(x,{id:D,elt:Pe},!0),onkeydown:(Pe,Dt)=>{Dt.key==="d"&&Es(D,Pe)},get value(){return f(a)[D]},set value(Pe){f(a)[D]=Pe}})}le(()=>{ve(J,"id",`isometry${D+1}`),ve(J,"name",`isometry${D+1}`),ve(fe,"for",`isometry${D+1}`),se(Te,`Isometry ${D+1}`)}),Wc(J,()=>f(o)[D],pe=>f(o)[D]=pe),W(M,U)});var Is=N(Ms,2),ka=P(Is),zs=P(ka),Ta=P(zs);{let M=G(()=>!f(x)||f(bs)),D=G(()=>f(x)?void 0:"Select a matrix entry first");pf(Ta,{label:"Entry actions",get items(){return f(wa)},get disabled(){return f(M)},get title(){return f(D)}})}var Aa=N(zs,2);Ff(Aa,{get value(){return f(R)},onchange:z,get plot(){return et.shown},get message(){return et.message}});var Rs=N(Is,2),Lt=N(P(Rs),2),pi=P(Lt);pi.value=pi.__value="";var Ma=N(pi);nt(Ma,17,()=>Wi,hn,(M,D)=>{var U=xu(),J=P(U),fe={};le(()=>{se(J,f(D).name),fe!==(fe=f(D).name)&&(U.__value=f(D).name)}),W(M,U)});var Ps;vs(Lt);var Cs=N(Rs,2),Ls=P(Cs),en=N(P(Ls),2),vi=P(en);vi.value=vi.__value="";var Ia=N(vi);nt(Ia,17,()=>f(pa),({action:M,name:D,enabled:U})=>M,(M,D)=>{let U=()=>f(D).action,J=()=>f(D).name,fe=()=>f(D).enabled;var Te=_u(),tn=P(Te),pe={};le(()=>{Te.disabled=!fe(),se(tn,J()),pe!==(pe=U())&&(Te.value=(Te.__value=U())??"")}),W(M,Te)}),en.value=en.__value="";var za=N(Ls,2),Ra=P(za),Ds=N(Cs,2),Os=P(Ds),mi=P(Os),Ns=N(mi,2),Pa=N(Os,2),gi=P(Pa);let Fs;var qs=P(gi),Bs=P(qs),Us=N(P(Bs)),yi=P(Us);yi.value=yi.__value="plain";var Gs=N(yi);Gs.value=Gs.__value="generator";var Ca=N(Bs,2),Vs=N(P(Ca)),wi=P(Vs);wi.value=wi.__value="none";var bi=N(wi);bi.value=bi.__value="partial";var Hs=N(bi);Hs.value=Hs.__value="full";var Ws=N(qs,2),js=P(Ws),La=P(js),Ys=N(js,2),xi=P(Ys);xi.value=xi.__value="none";var _i=N(xi);_i.value=_i.__value="plain";var Xs=N(_i);Xs.value=Xs.__value="colored";var Da=N(Ws,2);nt(Da,20,()=>[0,1],hn,(M,D)=>{var U=Su(),J=P(U);le(()=>se(J,f(j)===D?"Stop animation":`Animate! (${D+1})`)),he("click",U,()=>Pt(D)),W(M,U)});var Oa=N(gi,2);let Ks;var Zs=N(Ds,2),Qs=P(Zs),Na=P(Qs),Js=N(Zs,2),Si=N(P(Js),2);nt(Si,21,()=>Tn,hn,(M,D)=>{var U=Eu(),J=P(U),fe={};le(()=>{se(J,f(D).name),fe!==(fe=f(D).name)&&(U.__value=f(D).name)}),W(M,U)});var $s=N(Si,4),Ei=P($s);Ei.value=Ei.__value="high";var er=N(Ei);er.value=er.__value="low";var Fa=N(Js,2),qa=P(Fa),Ba=P(qa);le(M=>{ui.disabled=!f(Ct)&&!ae.canUndo,di.disabled=f(Ct)||!ae.canRedo,$t.disabled=f(Ct)||!ae.control,ve($t,"aria-label",f(ci).label),ve($t,"title",f(ci).label),ve(Ea,"d",f(ci).icon),Ps!==(Ps=f(fi))&&(Lt.value=(Lt.__value=f(fi))??"",En(Lt,f(fi))),en.disabled=f(bs),se(Ra,Rn.message??""),ve(mi,"aria-selected",!f(v)),ve(Ns,"aria-selected",f(v)),Fs=ts(gi,1,"view-tab svelte-1n46o8q",null,Fs,{hidden:f(v)}),se(La,`Dirichlet domain${!f(m)||f(m).discrete?"":f(m).outlined?" (approx.)":" (none)"}`),Ks=ts(Oa,1,"view-tab svelte-1n46o8q",null,Ks,{hidden:!f(v)}),se(Na,f(C)?"URL reference copied":"Copy URL reference"),ve(Ba,"src",M)},[()=>Gt().ui.githubImage]),he("click",ui,_s),he("click",di,Ss),he("click",$t,ma),he("change",Lt,M=>ba(M.currentTarget.value)),he("change",en,M=>va(M.currentTarget)),he("click",mi,()=>A(v,!1)),he("click",Ns,()=>A(v,!0)),sn(Us,()=>f(p),M=>A(p,M)),sn(Vs,()=>f(g),M=>A(g,M)),sn(Ys,()=>f(y),M=>A(y,M)),he("click",Qs,V),sn(Si,()=>f(n),M=>A(n,M)),sn($s,()=>f(s),M=>A(s,M)),W(t,ks),zt()}ri(["click","change"]);Tc(Tu,{target:document.getElementById("app")});
