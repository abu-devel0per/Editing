// Mockup helper: fills [data-u] with Unsplash photos (id + width), as <img src> or CSS background.
const U=(id,w)=>`https://images.unsplash.com/${id}?w=${w||1600}&q=82&auto=format&fit=crop`;
document.querySelectorAll('[data-u]').forEach(e=>{const s=U(e.dataset.u,e.dataset.w);e.tagName==='IMG'?e.src=s:e.style.backgroundImage=`url(${s})`});
