
// SYSTEM BOOT — short intro, then reveal the portfolio once the page is ready.
(() => {
  const screen = document.getElementById("boot-screen");
  if (!screen) return;
  document.body.classList.add("is-booting");
  const lines = [...screen.querySelectorAll("[data-boot-line]")];
  const bar = document.getElementById("boot-progress-bar");
  const status = document.getElementById("boot-status");
  const percent = document.getElementById("boot-percent");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const startedAt = performance.now();
  let finished = false;
  const stages = [
    {at:120,line:0,value:22,label:"INITIALIZING..."},
    {at:330,line:1,value:48,label:"LOADING MODULES..."},
    {at:560,line:2,value:76,label:"PREPARING ENVIRONMENT..."},
    {at:790,line:3,value:100,label:"SYSTEM READY"}
  ];
  stages.forEach(stage => setTimeout(() => {
    if (finished) return;
    lines[stage.line]?.classList.add("is-visible");
    if (bar) bar.style.width = stage.value + "%";
    if (status) status.textContent = stage.label;
    if (percent) percent.textContent = String(stage.value).padStart(2,"0") + "%";
  }, reducedMotion ? 0 : stage.at));
  function reveal() {
    if (finished) return;
    finished = true;
    lines.forEach(line => line.classList.add("is-visible"));
    if (bar) bar.style.width = "100%";
    if (status) status.textContent = "SYSTEM READY";
    if (percent) percent.textContent = "100%";
    const minDuration = reducedMotion ? 0 : 850;
    const wait = Math.max(0, minDuration - (performance.now() - startedAt));
    setTimeout(() => {
      screen.classList.add("is-leaving");
      document.body.classList.remove("is-booting");
      setTimeout(() => screen.remove(), reducedMotion ? 0 : 600);
    }, wait);
  }
  if (document.readyState === "complete") reveal();
  else window.addEventListener("load", reveal, {once:true});
  setTimeout(reveal, 4000);
})();
// Detect touch-first/mobile devices and keep the layout in sync with rotation/resizing.
(() => {
  const mobileQuery = window.matchMedia("(max-width: 760px), (pointer: coarse) and (max-width: 1024px)");
  const updateDeviceMode = () => {
    document.body.classList.toggle("mobile-device", mobileQuery.matches);
    document.documentElement.dataset.device = mobileQuery.matches ? "mobile" : "desktop";
  };
  updateDeviceMode();
  if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", updateDeviceMode);
  else mobileQuery.addListener(updateDeviceMode);
  window.addEventListener("orientationchange", updateDeviceMode, { passive: true });
})();

const USER = "drjhn291";
const REPOS = ["footprint-audit", "offset-watcher", "discord-username-finder", "discord-badge-spoofer"];
let githubDashboardLoaded = false;
let discordPresenceStarted = false;

document.getElementById("year").textContent = new Date().getFullYear();

function showView(viewName, updateHistory = true) {
  if (viewName === "stats" && !githubDashboardLoaded) {
    githubDashboardLoaded = true;
    loadGitHubDashboard();
  }
  if (viewName === "discord") {
    if (!discordPresenceStarted) {
      discordPresenceStarted = true;
      loadDiscordPresence();
    }
    if (!lanyardEnabled) connectLanyard();
  } else if (lanyardEnabled) {
    stopLanyard();
  }
  const views = [...document.querySelectorAll(".view")];
  const target = document.getElementById(viewName);
  if (!target) return;

  views.forEach(view => {
    const isActive = view === target;
    view.classList.toggle("active", isActive);
    view.hidden = !isActive;
  });

  document.querySelectorAll("[data-view]").forEach(control => {
    const isActive = control.dataset.view === viewName;
    if (control.classList.contains("nav-link")) {
      control.classList.toggle("active", isActive);
      if (isActive) control.setAttribute("aria-current", "page");
      else control.removeAttribute("aria-current");
    }
  });

  if (updateHistory) history.pushState({ view: viewName }, "", `#${viewName}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-view]").forEach(control => {
  control.addEventListener("click", event => {
    event.preventDefault();
    showView(control.dataset.view);
  });
});

window.addEventListener("popstate", () => {
  showView(location.hash.slice(1) || "home", false);
});

const initialView = location.hash.slice(1);
showView(document.getElementById(initialView) ? initialView : "home", false);

async function loadGitHubDashboard() {
  const setText = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };

  const setHTML = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.innerHTML = value;
  };

  const apiFetch = async path => {
    const response = await fetch(`https://api.github.com/${path}`, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store"
    });
    if (!response.ok) throw new Error(`GitHub API ${response.status}`);
    return response.json();
  };

  const profileTask = apiFetch(`users/${USER}`).then(profile => {
    setText("g-followers", profile.followers ?? 0);
    setText("g-following", profile.following ?? 0);
    setText("g-since", profile.created_at ? new Date(profile.created_at).getFullYear() : "—");
    setText("github-bio", profile.bio || "Developer · Tech enthusiast");
    setText("repo-count", profile.public_repos ?? "—");
    setText("joined-year", profile.created_at ? new Date(profile.created_at).getFullYear() : "—");
  }).catch(error => {
    console.info("GitHub profile unavailable:", error.message);
    setText("github-bio", "Developer · Tech enthusiast");
    setText("g-followers", "—");
    setText("g-following", "—");
    setText("g-since", "—");
  });

  const reposTask = apiFetch(`users/${USER}/repos?per_page=100&sort=updated`).then(repos => {
    const publicRepos = repos.filter(repo => !repo.fork);
    const stars = repos.reduce((sum, repo) => sum + (repo.stargazers_count || 0), 0);
    const forks = repos.reduce((sum, repo) => sum + (repo.forks_count || 0), 0);
    setText("g-repos", publicRepos.length);
    setText("g-stars", stars);
    setText("g-forks", forks);
    setText("repo-count", publicRepos.length);
    setText("star-count", stars);
    setText("fork-count", forks);

    document.querySelectorAll("[data-stars]").forEach(node => {
      const repo = repos.find(item => item.name.toLowerCase() === node.dataset.stars.toLowerCase());
      if (repo) node.textContent = `☆ ${repo.stargazers_count || 0}`;
    });

    const languageTotals = {};
    publicRepos.forEach(repo => {
      if (repo.language) languageTotals[repo.language] = (languageTotals[repo.language] || 0) + 1;
    });
    const sorted = Object.entries(languageTotals).sort((a, b) => b[1] - a[1]).slice(0, 7);
    const total = sorted.reduce((sum, item) => sum + item[1], 0) || 1;
    setHTML("language-bars", sorted.length ? sorted.map(([name, count]) => {
      const percent = Math.round(count / total * 100);
      return `<div class="language-row"><div class="language-label"><span>${name.replace(/[&<>]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[char]))}</span><span>${percent}%</span></div><div class="language-track"><div class="language-fill" style="width:${Math.max(2, percent)}%"></div></div></div>`;
    }).join("") : '<p class="muted">No public language data available yet.</p>');
  }).catch(error => {
    console.info("GitHub repositories unavailable:", error.message);
    setText("g-repos", "—");
    setText("g-stars", "—");
    setText("g-forks", "—");
    setText("repo-count", "—");
    setText("star-count", "—");
    setText("fork-count", "—");
    setHTML("language-bars", "");
  });

  const eventsTask = apiFetch(`users/${USER}/events/public?per_page=10`).then(events => {
    const labels = {
      PushEvent: "Pushed commits",
      CreateEvent: "Created a repository or branch",
      WatchEvent: "Starred a repository",
      ForkEvent: "Forked a repository",
      IssuesEvent: "Updated an issue",
      PullRequestEvent: "Updated a pull request",
      ReleaseEvent: "Published a release"
    };
    const recent = events.filter(event => labels[event.type]).slice(0, 6);
    setHTML("github-activity", recent.length ? recent.map(event => {
      const repoName = (event.repo?.name || "GitHub").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
      const when = new Date(event.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      return `<div class="activity-item"><b>${labels[event.type]}</b><span>${repoName} · ${when}</span></div>`;
    }).join("") : '<p class="muted">No recent public events found.</p>');
  }).catch(error => {
    console.info("GitHub activity unavailable:", error.message);
    setHTML("github-activity", "");
  });

  await Promise.all([profileTask, reposTask, eventsTask]);

}




// Live Discord presence via the public Lanyard service.
const DISCORD_USER_ID = "713321239531356230";
let lanyardSocket;
let lanyardEnabled = false;
let lanyardHeartbeat;
let lanyardReconnectTimer;

function setDiscordText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

function renderDiscordPresence(presence) {
  if (!presence) return;
  const user = presence.discord_user || {};
  const status = presence.discord_status || "offline";
  const statusNames = { online: "Online", idle: "Idle", dnd: "Do not disturb", offline: "Offline" };
  const statusNode = document.getElementById("discord-status");
  if (statusNode) {
    statusNode.replaceChildren();
    const dot = document.createElement("i");
    dot.className = "presence-dot presence-" + (status === "dnd" ? "dnd" : status);
    statusNode.append(dot, document.createTextNode(statusNames[status] || "Offline"));
  }
  setDiscordText("discord-username", user.global_name || user.username || "Discord user");
  const avatar = document.getElementById("discord-avatar");
  if (avatar && user.id && user.avatar) {
    const ext = user.avatar.startsWith("a_") ? "gif" : "png";
    avatar.src = `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
  }

  const activityRoot = document.getElementById("discord-activity");
  const spotifyRoot = document.getElementById("discord-spotify");
  if (activityRoot) {
    const activity = (presence.activities || []).find(item => {
      const activityName = (item.name || "").toLowerCase();
      const isSpotifyActivity = activityName.includes("spotify") || (presence.listening_to_spotify && item.type === 2);
      return item.type !== 4 && !isSpotifyActivity;
    });
    activityRoot.replaceChildren();
    const icon = document.createElement("span");
    icon.className = "activity-icon";
    icon.textContent = activity ? "◈" : "◌";
    const details = document.createElement("div");
    const title = document.createElement("b");
    title.textContent = activity ? (activity.name || "Activity") : "No activity";
    details.append(title);
    if (activity) {
      const subtitle = document.createElement("small");
      subtitle.textContent = [activity.details, activity.state].filter(Boolean).join(" · ") || "Active on Discord";
      details.append(subtitle);
    }
    activityRoot.append(icon, details);
  }

  if (spotifyRoot) {
    const spotify = presence.spotify;
    if (presence.listening_to_spotify && spotify) {
      spotifyRoot.hidden = false;
      spotifyRoot.replaceChildren();
      const cover = document.createElement("img");
      cover.src = spotify.album_art_url || "";
      cover.alt = "Album artwork";
      const details = document.createElement("div");
      const title = document.createElement("b");
      title.textContent = "♫ " + (spotify.song || "Listening on Spotify");
      const subtitle = document.createElement("small");
      subtitle.textContent = [spotify.artist, spotify.album].filter(Boolean).join(" · ");
      details.append(title, subtitle);
      spotifyRoot.append(cover, details);
    } else {
      spotifyRoot.hidden = true;
      spotifyRoot.replaceChildren();
    }
  }
}

async function loadDiscordPresence() {
  try {
    const response = await fetch(`https://api.lanyard.rest/v1/users/${DISCORD_USER_ID}`);
    const result = await response.json();
    if (result.success && result.data) renderDiscordPresence(result.data);
    else setDiscordText("discord-username", "Presence unavailable");
  } catch (_) {
    setDiscordText("discord-username", "Discord presence temporarily unavailable");
  }
}

function connectLanyard() {
  if (lanyardSocket && (lanyardSocket.readyState === WebSocket.CONNECTING || lanyardSocket.readyState === WebSocket.OPEN)) return;
  lanyardEnabled = true;
  clearTimeout(lanyardReconnectTimer);
  const socket = new WebSocket("wss://api.lanyard.rest/socket");
  lanyardSocket = socket;
  socket.addEventListener("message", event => {
    let packet;
    try { packet = JSON.parse(event.data); } catch (_) { return; }
    if (packet.op === 1) {
      const interval = packet.d.heartbeat_interval;
      clearInterval(lanyardHeartbeat);
      lanyardHeartbeat = setInterval(() => {
        if (lanyardSocket.readyState === WebSocket.OPEN) lanyardSocket.send(JSON.stringify({op:3}));
      }, interval);
      lanyardSocket.send(JSON.stringify({op:2,d:{subscribe_to_id:DISCORD_USER_ID}}));
    } else if (packet.op === 0 && packet.t === "INIT_STATE") {
      renderDiscordPresence(packet.d);
    } else if (packet.op === 0 && packet.t === "PRESENCE_UPDATE") {
      renderDiscordPresence(packet.d);
    }
  });
  socket.addEventListener("close", () => {
    clearInterval(lanyardHeartbeat);
    if (lanyardSocket === socket) lanyardSocket = null;
    if (lanyardEnabled) lanyardReconnectTimer = setTimeout(connectLanyard, 10000);
  });
  socket.addEventListener("error", () => socket.close());
}

function stopLanyard() {
  lanyardEnabled = false;
  clearInterval(lanyardHeartbeat);
  clearTimeout(lanyardReconnectTimer);
  const socket = lanyardSocket;
  lanyardSocket = null;
  if (socket && socket.readyState < WebSocket.CLOSING) socket.close(1000, "Discord section closed");
}



// Project Explorer filters, search and project detail modal.
(() => {
  const cards = [...document.querySelectorAll(".project-grid .project-card")];
  const filters = [...document.querySelectorAll(".explorer-filter")];
  const search = document.getElementById("project-search");
  let activeFilter = "all";
  const apply = () => {
    const query = (search?.value || "").trim().toLowerCase();
    cards.forEach(card => {
      const categories = (card.dataset.category || "").split(" ");
      const haystack = card.innerText.toLowerCase();
      card.hidden = !( (activeFilter === "all" || categories.includes(activeFilter)) && haystack.includes(query) );
    });
  };
  filters.forEach(button => button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filters.forEach(item => item.classList.toggle("active", item === button));
    apply();
  }));
  search?.addEventListener("input", apply);
  const overlay = document.getElementById("project-overlay");
  cards.forEach(card => {
    const button = card.querySelector(".project-details");
    button?.addEventListener("click", () => {
      const title = card.querySelector("h2")?.textContent || "Project";
      const description = card.querySelector(".project-info p")?.textContent || "";
      const tags = [...card.querySelectorAll(".tags span")].map(tag => tag.textContent);
      const link = card.querySelector(".project-bottom a")?.href || "https://github.com/drjhn291";
      document.getElementById("project-modal-title").textContent = title;
      document.getElementById("project-modal-description").textContent = description;
      const tagRoot = document.getElementById("project-modal-tags");
      tagRoot.replaceChildren(...tags.map(label => { const span=document.createElement("span"); span.textContent=label; return span; }));
      document.getElementById("project-modal-link").href = link;
      overlay.hidden = false;
    });
  });
})();

// Interactive terminal and Ctrl+K command palette.
(() => {
  const terminalOverlay = document.getElementById("terminal-overlay");
  const paletteOverlay = document.getElementById("palette-overlay");
  const terminalInput = document.getElementById("terminal-input");
  const paletteInput = document.getElementById("palette-input");
  const output = document.getElementById("terminal-output");
  const navItems = [
    {label:"Home",detail:"Landing page",action:()=>showView("home")},
    {label:"About",detail:"About me",action:()=>showView("about")},
    {label:"Projects",detail:"Project Explorer",action:()=>showView("projects")},
    {label:"Stack",detail:"Languages and tools",action:()=>showView("skills")},
    {label:"Cybersecurity Lab",detail:"Security workbench",action:()=>showView("lab")},
    {label:"GitHub",detail:"Public activity and stats",action:()=>showView("stats")},
    {label:"Discord",detail:"Live presence",action:()=>showView("discord")},
    {label:"Support",detail:"Support information",action:()=>showView("support")},
    {label:"Contact",detail:"Get in touch",action:()=>showView("contact")},
    {label:"Privacy & cookies",detail:"Privacy information and cookie policy",action:()=>showView("privacy")},
    {label:"Open terminal",detail:"Interactive shell",action:openTerminal}
  ];
  let paletteIndex = 0;
  let filteredItems = navItems;
  function openTerminal(){paletteOverlay.hidden=true;terminalOverlay.hidden=false;setTimeout(()=>terminalInput.focus(),30);}
  function openPalette(){terminalOverlay.hidden=true;paletteOverlay.hidden=false;paletteInput.value="";renderPalette();setTimeout(()=>paletteInput.focus(),30);}
  function closeOverlays(){terminalOverlay.hidden=true;paletteOverlay.hidden=true;document.getElementById("project-overlay").hidden=true;}
  document.getElementById("terminal-toggle")?.addEventListener("click",openTerminal);
  document.querySelectorAll("[data-open-terminal]").forEach(button=>button.addEventListener("click",openTerminal));
  document.getElementById("palette-toggle")?.addEventListener("click",openPalette);
  document.querySelectorAll("[data-close-overlay]").forEach(button=>button.addEventListener("click",closeOverlays));
  [terminalOverlay,paletteOverlay,document.getElementById("project-overlay")].forEach(overlay=>overlay.addEventListener("click",event=>{if(event.target===overlay)closeOverlays();}));
  document.addEventListener("keydown",event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();openPalette();}
    if(event.key==="Escape")closeOverlays();
  });
  const commands = {
    help: "Available commands: help, about, projects, skills, lab, github, contact, clear, date.",
    about: "drjhn291 — independent developer interested in software, cybersecurity and digital systems.",
    projects: "Featured work: Footprint Audit, Offset Watcher, Discord Username Finder and Discord Badge Spoofer.",
    skills: "Languages: Python, C, C++, C#, JavaScript, HTML and CSS. Tools include Git, Linux, Wireshark, Burp Suite, Nmap and more.",
    lab: "Cybersecurity Lab: tools, responsible practice environments and technical research.",
    github: "Opening github.com/drjhn291",
    contact: "Find me on GitHub: github.com/drjhn291",
    support: "Support is currently unavailable.",
    date: new Date().toLocaleDateString(),
    clear: ""
  };
  function addLine(text, className="terminal-output-line"){
    const p=document.createElement("p");p.className="terminal-line "+className;p.textContent=text;output.append(p);output.scrollTop=output.scrollHeight;
  }
  document.getElementById("terminal-form").addEventListener("submit",event=>{
    event.preventDefault();
    const command=terminalInput.value.trim().toLowerCase();
    if(!command)return;
    addLine("visitor@drjhn291 ~ $ "+command,"terminal-command");
    terminalInput.value="";
    if(command==="clear"){output.replaceChildren();return;}
    if(commands[command]!==undefined)addLine(commands[command]);
    else addLine("Command not found. Type 'help' to see available commands.");
    if(command==="github")window.open("https://github.com/drjhn291","_blank","noopener");
    if(command==="projects")showView("projects");
    if(command==="skills")showView("skills");
    if(command==="lab")showView("lab");
    if(command==="about")showView("about");
    if(command==="contact")showView("contact");
    if(command==="support")showView("support");
  });
  function renderPalette(){
    const query=paletteInput.value.trim().toLowerCase();
    filteredItems=navItems.filter(item=>(item.label+" "+item.detail).toLowerCase().includes(query));
    paletteIndex=0;
    const root=document.getElementById("palette-results");root.replaceChildren();
    filteredItems.forEach((item,index)=>{
      const button=document.createElement("button");button.type="button";button.className="palette-item"+(index===0?" active":"");
      const label=document.createElement("span");label.textContent=item.label;
      const detail=document.createElement("small");detail.textContent=item.detail;
      button.append(label,detail);button.addEventListener("click",()=>{closeOverlays();item.action();});root.append(button);
    });
    if(!filteredItems.length){const empty=document.createElement("p");empty.className="terminal-output-line";empty.textContent="No matching commands.";root.append(empty);}
  }
  paletteInput.addEventListener("input",renderPalette);
  paletteInput.addEventListener("keydown",event=>{
    if(event.key==="ArrowDown"||event.key==="ArrowUp"){
      event.preventDefault();paletteIndex=(paletteIndex+(event.key==="ArrowDown"?1:-1)+filteredItems.length)%Math.max(1,filteredItems.length);
      document.querySelectorAll(".palette-item").forEach((item,index)=>item.classList.toggle("active",index===paletteIndex));
    }
    if(event.key==="Enter"&&filteredItems[paletteIndex]){closeOverlays();filteredItems[paletteIndex].action();}
  });
  renderPalette();
})();
