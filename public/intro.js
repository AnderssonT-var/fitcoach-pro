/* Intro al abrir la app (ver #vf-intro en index.html): una vez por sesión; con «reducir movimiento» no se muestra.
   Va en un archivo aparte porque la política de seguridad no permite scripts dentro del HTML. */
(function () {
  var el = document.getElementById("vf-intro"), seen = false;
  try { seen = sessionStorage.getItem("vf-intro") === "1"; sessionStorage.setItem("vf-intro", "1"); } catch (e) {}
  if (seen || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { el.remove(); return; }
  var gone = false, end = function () { if (gone) return; gone = true; el.classList.add("out"); setTimeout(function () { el.remove(); }, 480); };
  el.addEventListener("click", end);
  setTimeout(end, 2300);
})();
