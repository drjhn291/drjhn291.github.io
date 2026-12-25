
// Enforce HTTPS on GitHub Pages if accessed over plain HTTP.
if (location.protocol === "http:" && location.hostname.endsWith("github.io")) {
  location.replace("https:" + location.href.slice(5));
}

// SYSTEM BOOT — short intro once per session, then reveal the portfolio.
(() => {
  const screen = document.getElementById("boot-screen");
  if (!screen) return;
  if (sessionStorage.getItem("drjhn_booted")) {
    screen.remove();
    return;
  }
  sessionStorage.setItem("drjhn_booted", "1");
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

document.getElementById("year").textContent = new Date().getFullYear();

function showView(viewName, updateHistory = true) {
  if (!githubDashboardLoaded) {
    githubDashboardLoaded = true;
    loadGitHubDashboard();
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

  const titles = {
    home: "drjhn291 — Developer Portfolio",
    about: "About — drjhn291",
    projects: "Projects — drjhn291",
    skills: "Stack & Tools — drjhn291",
    lab: "Cybersecurity Lab — drjhn291",
    stats: "GitHub Activity — drjhn291",
    support: "Support — drjhn291",
    privacy: "Privacy & Legal — drjhn291",
    contact: "Contact — drjhn291"
  };
  document.title = titles[viewName] || "drjhn291 — Developer Portfolio";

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
    const cacheKey = `drjhn_gh_${path}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.ts < 600000) return parsed.data;
      }
    } catch {}
    const response = await fetch(`https://api.github.com/${path}`, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store"
    });
    if (!response.ok) throw new Error(`GitHub API ${response.status}`);
    const data = await response.json();
    try { sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data })); } catch {}
    return data;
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
    help: "Commands: help, whoami, neofetch, ls, about, projects, skills, lab, stats, privacy, legal, support, contact, open <repo>, clear, date.",
    whoami: "visitor@drjhn291 (public portfolio session — client-side only, zero tracking)",
    ls: "home/  about/  projects/  stack/  cyber-lab/  github/  support/  privacy/  contact/",
    neofetch: "drjhn291@github.io\n------------------\nOS: Static Web (GitHub Pages)\nStack: C++20, Python, C, C#, JS\nFocus: Software, OSINT & Cybersecurity\nLicense: MIT (Open Source)",
    about: "drjhn291 — independent developer interested in software, cybersecurity and digital systems.",
    projects: "Featured work: footprint-audit, offset-watcher, discord-username-finder, discord-badge-spoofer. Type 'open <repo>' to inspect on GitHub.",
    skills: "Languages: Python, C, C++, C#, JavaScript, HTML, CSS. Tools: Git, Linux, Wireshark, Burp Suite, Nmap, Ghidra, IDA Pro.",
    lab: "Cybersecurity Lab: tools, responsible practice environments and technical research.",
    stats: "Switching to live GitHub activity & language breakdown...",
    privacy: "Opening Privacy, Cookies & Legal Notice...",
    legal: "Personal non-commercial portfolio by drjhn291. MIT License. Zero analytics or tracking cookies.",
    github: "Opening github.com/drjhn291",
    contact: "Find me on GitHub: github.com/drjhn291",
    support: "Support the work: star the repositories you like and follow drjhn291 on GitHub.",
    date: new Date().toLocaleDateString(),
    clear: ""
  };
  const cmdHistory = [];
  let historyIndex = -1;
  function addLine(text, className="terminal-output-line"){
    const p=document.createElement("p");p.className="terminal-line "+className;p.textContent=text;output.append(p);output.scrollTop=output.scrollHeight;
  }
  terminalInput.addEventListener("keydown", event => {
    if (event.key === "ArrowUp" && cmdHistory.length) {
      event.preventDefault();
      historyIndex = historyIndex <= 0 ? cmdHistory.length - 1 : historyIndex - 1;
      terminalInput.value = cmdHistory[historyIndex];
    } else if (event.key === "ArrowDown" && cmdHistory.length) {
      event.preventDefault();
      historyIndex = historyIndex >= cmdHistory.length - 1 ? -1 : historyIndex + 1;
      terminalInput.value = historyIndex === -1 ? "" : cmdHistory[historyIndex];
    } else if (event.key === "Tab") {
      event.preventDefault();
      const val = terminalInput.value.trim().toLowerCase();
      if (!val) return;
      const match = Object.keys(commands).find(c => c.startsWith(val));
      if (match) terminalInput.value = match;
    }
  });
  document.getElementById("terminal-form").addEventListener("submit",event=>{
    event.preventDefault();
    const raw=terminalInput.value.trim();
    const command=raw.toLowerCase();
    if(!command)return;
    cmdHistory.push(raw);
    historyIndex = -1;
    addLine("visitor@drjhn291 ~ $ "+raw,"terminal-command");
    terminalInput.value="";
    if(command==="clear"){output.replaceChildren();return;}
    if(command.startsWith("open ")){
      const repo=command.slice(5).trim();
      if(REPOS.includes(repo)){
        addLine(`Opening github.com/drjhn291/${repo}...`);
        window.open(`https://github.com/drjhn291/${repo}`,"_blank","noopener,noreferrer");
      } else {
        addLine(`Unknown repo '${repo}'. Try: ${REPOS.join(", ")}`);
      }
      return;
    }
    if(commands[command]!==undefined)addLine(commands[command]);
    else addLine("Command not found. Type 'help' to see available commands.");
    if(command==="github")window.open("https://github.com/drjhn291","_blank","noopener,noreferrer");
    if(command==="projects")showView("projects");
    if(command==="skills")showView("skills");
    if(command==="lab")showView("lab");
    if(command==="about")showView("about");
    if(command==="contact")showView("contact");
    if(command==="support")showView("support");
    if(command==="stats")showView("stats");
    if(command==="privacy"||command==="legal")showView("privacy");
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

// Scroll progress bar and desktop card spotlight.
(() => {
  const bar = document.getElementById("scroll-progress");
  if (bar) {
    const updateBar = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = max > 0 ? `${Math.min(100, (window.scrollY / max) * 100)}%` : "0%";
    };
    window.addEventListener("scroll", updateBar, { passive: true });
    updateBar();
  }
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll(".project-card, .snapshot-card").forEach(card => {
      card.addEventListener("pointermove", event => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
        card.style.setProperty("--my", `${event.clientY - rect.top}px`);
      }, { passive: true });
    });
  }
})();
