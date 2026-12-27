/* Google Analytics for sangyana.com.
   Cookies stay off in Europe and the UK, where the law asks for consent first.
   Nothing is sent from a local copy of the site. */
(function () {
  var ID = "G-M326RZJKYS";
  if (!/(^|\.)sangyana\.com$/.test(location.hostname)) return;

  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = gtag;

  var off = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
  gtag("consent", "default", Object.assign({ analytics_storage: "granted" }, off));
  gtag("consent", "default", Object.assign({
    analytics_storage: "denied",
    region: ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT",
      "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH"]
  }, off));

  gtag("js", new Date());
  gtag("config", ID, { allow_google_signals: false, allow_ad_personalization_signals: false });

  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
  document.head.appendChild(s);

  // Taps through to our Instagram page.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href*="instagram.com/sang.yana"]');
    if (a) gtag("event", "instagram_click");
  });

  // How far people read in a journey: halfway, and the last day.
  var days = document.querySelectorAll(".chapter.day");
  if (days.length && "IntersectionObserver" in window) {
    var marks = [[days[Math.floor(days.length / 2)], "story_halfway"], [days[days.length - 1], "story_finished"]];
    marks.forEach(function (m) {
      var io = new IntersectionObserver(function (seen) {
        if (!seen[0].isIntersecting) return;
        io.disconnect();
        gtag("event", m[1]);
      });
      io.observe(m[0]);
    });
  }
})();
