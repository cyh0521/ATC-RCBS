// Mission files contain data only; the local service validates them before saving.
(()=>{const id=new URLSearchParams(location.search).get('mission')||'introductory';
if(!/^[a-z0-9-]+$/.test(id))throw new Error('Invalid mission ID');
document.write('<script src="missions/'+id+'.js?v='+Date.now()+ '"><\/script>');})();
