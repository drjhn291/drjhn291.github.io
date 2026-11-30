const USER = "drjhn291";
const REPOS = ["footprint-audit", "offset-watcher", "discord-username-finder", "discord-badge-spoofer"];

document.getElementById("year").textContent = new Date().getFullYear();

async function loadGitHubData() {
  const headers = { "Accept": "application/vnd.github+json" };
  try {
    const [profileResponse, reposResponse] = await Promise.all([
      fetch(`https://api.github.com/users/${USER}`, { headers }),
      fetch(`https://api.github.com/users/${USER}/repos?per_page=100&sort=updated`, { headers })
    ]);
    if (!profileResponse.ok || !reposResponse.ok) throw new Error("GitHub API unavailable");
    const [profile, repos] = await Promise.all([profileResponse.json(), reposResponse.json()]);
    const publicRepos = repos.filter(repo => !repo.fork && !repo.private);
    const stars = repos.reduce((sum, repo) => sum + (repo.stargazers_count || 0), 0);
    const forks = repos.reduce((sum, repo) => sum + (repo.forks_count || 0), 0);
    document.getElementById("repo-count").textContent = profile.public_repos ?? publicRepos.length;
    document.getElementById("star-count").textContent = stars;
    document.getElementById("fork-count").textContent = forks;
    document.getElementById("joined-year").textContent = new Date(profile.created_at).getFullYear();

    for (const repoName of REPOS) {
      const repo = repos.find(item => item.name === repoName);
      const target = document.querySelector(`[data-stars="${repoName}"]`);
      if (target && repo) target.textContent = `☆ ${repo.stargazers_count}`;
    }
  } catch (error) {
    document.querySelectorAll(".stat strong").forEach(el => {
      if (el.textContent === "—") el.textContent = "—";
    });
    console.info("Live GitHub stats could not be loaded. The portfolio itself still works.", error);
  }
}
loadGitHubData();
