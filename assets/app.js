(function () {
  var nav = document.getElementById('nav');
  var onScroll = function () {
    if (window.scrollY > 12) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  // شبكة أمان: لو المراقب ما اشتغلش لأي سبب، أظهر كل حاجة بعد ثانيتين
  setTimeout(function () {
    items.forEach(function (el) { el.classList.add('in'); });
  }, 2000);

  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();
