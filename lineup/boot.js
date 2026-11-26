// Starts fetching today's puzzle the moment the page begins loading, before the main script is ready.
// (Its own file because the page's security policy does not allow inline scripts.)
(function () {
  var d = new Date(), p = function (n) { return n < 10 ? "0" + n : "" + n; };
  var date = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  window.__lineup = { date: date, puzzle: fetch("/lineup/puzzles/" + date + ".json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }) };
})();
