(function(){var f=document.getElementById('cr-form');if(!f)return;var m=document.getElementById('cr-msg');
f.addEventListener('submit',function(e){e.preventDefault();var t=f.request.value.trim();if(!t){m.textContent='Please write a few words first.';return;}
var b=f.querySelector('button');b.disabled=true;m.textContent='Sending…';
fetch('/api/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({request:t,site:location.hostname,website:f.website.value})})
.then(function(r){if(!r.ok)throw 0;f.reset();m.textContent='Thanks. We got your request.';})
.catch(function(){m.textContent='That didn’t go through. Please try again in a minute.';})
.then(function(){b.disabled=false;});});})();
