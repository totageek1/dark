"use strict";
/* DARK Forum (versao servidor): contas e posts ficam no servidor.
   Nick unico para todo mundo, sem e-mail. */
var CATEGORIES = ["Todas", "Mistérios", "Sinais e TVs", "Sonhos", "Relatos", "Pergunte à vidente"];
var session = null;          // nick logado
var me = null;               // dados da conta logada (inclui is_admin)
var threadsCache = [];       // lista vinda do servidor
var currentThreadId = null;
var currentCat = "Todas";
var searchTerm = "";
var searchTimer = null;

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function api(path, opts) {
  opts = opts || {};
  opts.headers = { "Content-Type": "application/json" };
  return fetch(path, opts).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (data) {
      if (!r.ok) throw new Error(data.error || "Algo deu errado. Tenta de novo.");
      return data;
    });
  });
}
function fmtWhen(tsSeconds) {
  var d = new Date(tsSeconds * 1000), now = new Date();
  var hh = ("0" + d.getHours()).slice(-2), mm = ("0" + d.getMinutes()).slice(-2);
  if (d.toDateString() === now.toDateString()) return "hoje, " + hh + ":" + mm;
  return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) +
    "/" + d.getFullYear() + ", " + hh + ":" + mm;
}
function hueOf(nick) {
  var h = 0;
  for (var i = 0; i < nick.length; i++) h = (h * 31 + nick.charCodeAt(i)) % 360;
  return h;
}
function avatarHTML(nick) {
  var hue = hueOf(nick);
  var initial = esc((nick.charAt(0) || "?").toUpperCase());
  return '<div class="avatar" style="background:linear-gradient(145deg,hsl(' + hue +
    ",55%,62%),hsl(" + ((hue + 40) % 360) + ',60%,38%))">' + initial + "</div>";
}
function bodyHTML(text) {
  return esc(text).replace(/@([A-Za-z0-9_.\-]+)/g, '<span class="mention">@$1</span>');
}
function showOnly(id) {
  ["view-home", "view-thread", "view-new"].forEach(function (v) {
    $(v).classList.toggle("hidden", v !== id);
  });
  window.scrollTo(0, 0);
}

/* ---------- Entrar / sair ---------- */
function enterForum() {
  $("view-login").classList.add("hidden");
  $("view-forum").classList.remove("hidden");
  $("who-nick").textContent = session;
  $("reply-as").textContent = session;
  renderCats();
  renderThreads();
  showOnly("view-home");
}
function leaveForum() {
  api("/api/logout", { method: "POST", body: "{}" }).catch(function () {}).then(function () {
    session = null; me = null;
    $("view-forum").classList.add("hidden");
    $("view-login").classList.remove("hidden");
    showLoginForm();
  });
}
function showLoginForm() {
  $("form-login").classList.remove("hidden");
  $("form-register").classList.add("hidden");
  $("login-msg").textContent = ""; $("reg-msg").textContent = "";
}
function showRegisterForm() {
  $("form-login").classList.add("hidden");
  $("form-register").classList.remove("hidden");
  $("login-msg").textContent = ""; $("reg-msg").textContent = "";
}
$("btn-goto-register").addEventListener("click", showRegisterForm);
$("btn-back-login").addEventListener("click", showLoginForm);
$("btn-logout").addEventListener("click", leaveForum);

$("form-register").addEventListener("submit", function (ev) {
  ev.preventDefault();
  var nick = $("reg-nick").value.trim();
  var pass = $("reg-pass").value;
  var pass2 = $("reg-pass2").value;
  var msg = $("reg-msg");
  msg.className = "login-msg error";
  if (pass !== pass2) { msg.textContent = "As senhas não conferem. Digite a mesma senha nos dois campos."; return; }
  api("/api/register", { method: "POST", body: JSON.stringify({ nick: nick, password: pass }) })
    .then(function (data) {
      session = data.user.nick; me = data.user;
      msg.className = "login-msg ok";
      msg.textContent = "Conta criada! Entrando…";
      enterForum();
    })
    .catch(function (e) { msg.textContent = e.message; });
});

$("form-login").addEventListener("submit", function (ev) {
  ev.preventDefault();
  var nick = $("login-nick").value.trim();
  var pass = $("login-pass").value;
  var msg = $("login-msg");
  msg.className = "login-msg error";
  if (!nick || !pass) { msg.textContent = "Preencha o nick e a senha para entrar."; return; }
  api("/api/login", { method: "POST", body: JSON.stringify({ nick: nick, password: pass }) })
    .then(function (data) {
      session = data.user.nick; me = data.user;
      msg.textContent = "";
      enterForum();
    })
    .catch(function (e) { msg.textContent = e.message; });
});

/* ---------- Lista de tópicos ---------- */
function renderCats() {
  var html = "";
  CATEGORIES.forEach(function (c) {
    html += '<button class="chip' + (c === currentCat ? " on" : "") + '" data-cat="' + esc(c) + '">' + esc(c) + "</button>";
  });
  $("cats").innerHTML = html;
  Array.prototype.forEach.call($("cats").querySelectorAll(".chip"), function (chip) {
    chip.addEventListener("click", function () {
      currentCat = chip.getAttribute("data-cat");
      renderCats(); renderThreads();
    });
  });
  var sel = $("new-cat");
  sel.innerHTML = "";
  CATEGORIES.slice(1).forEach(function (c) {
    var o = document.createElement("option");
    o.value = c; o.textContent = c; sel.appendChild(o);
  });
}

function renderThreads() {
  var q = encodeURIComponent(searchTerm);
  api("/api/topics?q=" + q).then(function (data) {
    threadsCache = data.topics.filter(function (t) {
      return currentCat === "Todas" || t.category === currentCat;
    });
    $("thread-total").textContent = threadsCache.length
      ? "(" + threadsCache.length + (threadsCache.length === 1 ? " tópico)" : " tópicos)") : "";
    if (!threadsCache.length) {
      $("thread-list").innerHTML = '<div class="empty">Nada por aqui… Nenhum tópico bate com essa busca. Tente outra palavra ou crie um tópico novo.</div>';
      return;
    }
    var html = "";
    threadsCache.forEach(function (t) {
      html += '<button class="thread-row" data-id="' + t.id + '">' +
        avatarHTML(t.author) +
        '<span class="thread-main">' +
          '<span class="thread-title">' + esc(t.title) + "</span>" +
          '<span class="thread-meta">por <b>' + esc(t.author) + "</b> · " + esc(t.category) +
          "<br>última atividade " + esc(fmtWhen(t.updated_at)) + "</span>" +
        "</span>" +
        '<span class="thread-count"><b>' + t.post_count + "</b><span>" +
          (t.post_count === 1 ? "post" : "posts") + "</span></span>" +
      "</button>";
    });
    $("thread-list").innerHTML = html;
    Array.prototype.forEach.call($("thread-list").querySelectorAll(".thread-row"), function (row) {
      row.addEventListener("click", function () { openThread(row.getAttribute("data-id")); });
    });
  }).catch(function (e) {
    $("thread-list").innerHTML = '<div class="empty">' + esc(e.message) + "</div>";
  });
}
$("search-input").addEventListener("input", function () {
  searchTerm = this.value.trim();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderThreads, 250);
});

/* ---------- Tópico aberto ---------- */
function openThread(id) {
  api("/api/topics/" + id).then(function (data) {
    currentThreadId = data.topic.id;
    $("thread-title").textContent = data.topic.title;
    $("thread-cat").textContent = data.topic.category + " · iniciado por " + data.topic.author;
    var html = "";
    if (me && me.is_admin) {
      html += '<div style="margin:0 0 .7rem"><button class="btn btn-ghost" id="btn-del-topic">Apagar tópico (admin)</button></div>';
    }
    data.posts.forEach(function (p) {
      html += '<article class="post">' +
        '<div class="post-head">' + avatarHTML(p.nick) +
          '<div><div class="post-name">' + esc(p.nick) + '</div><div class="post-role">' + esc(p.rank) + "</div></div>" +
          '<div class="post-when">' + esc(fmtWhen(p.created_at)) + "</div>" +
        "</div>" +
        '<div class="post-body">' + bodyHTML(p.body) + "</div>" +
        (p.signature ? '<div class="post-sig">' + esc(p.signature) + "</div>" : "") +
        (me && me.is_admin ? '<div style="margin-top:.6rem"><button class="btn btn-ghost del-post" data-id="' + p.id + '">Apagar post</button></div>' : "") +
      "</article>";
    });
    $("post-list").innerHTML = html;
    var delTopic = $("btn-del-topic");
    if (delTopic) delTopic.addEventListener("click", function () {
      if (!confirm("Apagar este tópico inteiro?")) return;
      api("/api/topics/" + currentThreadId, { method: "DELETE" })
        .then(function () { renderThreads(); showOnly("view-home"); })
        .catch(function (e) { alert(e.message); });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".del-post"), function (btn) {
      btn.addEventListener("click", function () {
        if (!confirm("Apagar este post?")) return;
        api("/api/posts/" + btn.getAttribute("data-id"), { method: "DELETE" })
          .then(function (r) {
            if (r.topic_deleted) { renderThreads(); showOnly("view-home"); }
            else openThread(currentThreadId);
          })
          .catch(function (e) { alert(e.message); });
      });
    });
    $("reply-msg").textContent = "";
    $("reply-text").value = "";
    showOnly("view-thread");
  }).catch(function (e) { alert(e.message); });
}
$("btn-back-home").addEventListener("click", function () { renderThreads(); showOnly("view-home"); });

$("form-reply").addEventListener("submit", function (ev) {
  ev.preventDefault();
  var text = $("reply-text").value.trim();
  var msg = $("reply-msg");
  if (!text) { msg.className = "form-msg error"; msg.textContent = "Escreva algo antes de responder."; return; }
  api("/api/topics/" + currentThreadId + "/posts", {
    method: "POST", body: JSON.stringify({ body: text })
  }).then(function () {
    openThread(currentThreadId);
  }).catch(function (e) {
    msg.className = "form-msg error"; msg.textContent = e.message;
  });
});

/* ---------- Novo tópico ---------- */
function goNew() { $("new-msg").textContent = ""; showOnly("view-new"); }
$("btn-new-topic").addEventListener("click", goNew);
$("btn-top-new").addEventListener("click", goNew);
$("btn-back-new").addEventListener("click", function () { showOnly("view-home"); });

$("form-new-topic").addEventListener("submit", function (ev) {
  ev.preventDefault();
  var title = $("new-title").value.trim();
  var body = $("new-body").value.trim();
  var cat = $("new-cat").value;
  var msg = $("new-msg");
  if (title.length < 5) { msg.className = "form-msg error"; msg.textContent = "Dê um título com pelo menos 5 caracteres."; return; }
  if (!body) { msg.className = "form-msg error"; msg.textContent = "Escreva a primeira mensagem do tópico."; return; }
  api("/api/topics", {
    method: "POST", body: JSON.stringify({ category: cat, title: title, body: body })
  }).then(function (data) {
    $("new-title").value = ""; $("new-body").value = "";
    currentCat = "Todas"; searchTerm = ""; $("search-input").value = "";
    renderCats();
    openThread(data.id);
  }).catch(function (e) {
    msg.className = "form-msg error"; msg.textContent = e.message;
  });
});

/* ---------- Início: já está logado? ---------- */
api("/api/me").then(function (data) {
  if (data.user) { session = data.user.nick; me = data.user; enterForum(); }
  else showLoginForm();
}).catch(function () { showLoginForm(); });
