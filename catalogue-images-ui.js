/* Catalogue image markup helper. Photo URLs only; no emoji fallbacks. */
(function(){
 window.frCatalogueImageMarkup=function(url,name,thumb){
  const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const src=String(thumb||url||'').trim();
  return '<div class="fr-catalogue-photo" style="aspect-ratio:4/3;overflow:hidden;border-radius:12px;background:linear-gradient(135deg,#f5f7fa,#e7edf3)"><img loading="lazy" decoding="async" width="400" height="300" src="'+esc(src)+'" alt="'+esc(name)+'" style="width:100%;height:100%;object-fit:cover" onerror="this.onerror=null;this.style.display=\'none\';this.parentElement.classList.add(\'photo-unavailable\')"></div>';
 };
})();