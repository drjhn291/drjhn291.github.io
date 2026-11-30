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
  if (viewName === "discord" && !discordPresenceStarted) {
    discordPresenceStarted = true;
    loadDiscordPresence();
    connectLanyard();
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
      const repoName = event.repo?.name || "GitHub";
      const when = new Date(event.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      return `<div class="activity-item"><b>${labels[event.type]}</b><span>${repoName} · ${when}</span></div>`;
    }).join("") : '<p class="muted">No recent public events found.</p>');
  }).catch(error => {
    console.info("GitHub activity unavailable:", error.message);
    setHTML("github-activity", "");
  });

  await Promise.all([profileTask, reposTask, eventsTask]);

}


loadGitHubDashboard();


// Live Discord presence via the public Lanyard service.
const DISCORD_USER_ID = "713321239531356230";
let lanyardSocket;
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
  clearTimeout(lanyardReconnectTimer);
  lanyardSocket = new WebSocket("wss://api.lanyard.rest/socket");
  lanyardSocket.addEventListener("message", event => {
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
  lanyardSocket.addEventListener("close", () => {
    clearInterval(lanyardHeartbeat);
    lanyardReconnectTimer = setTimeout(connectLanyard, 10000);
  });
  lanyardSocket.addEventListener("error", () => lanyardSocket.close());
}

loadDiscordPresence();
connectLanyard();
