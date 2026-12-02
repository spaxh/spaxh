// Atualiza o README.md do perfil com linguagens, ferramentas e repositórios recentes.
// Só o conteúdo entre <!-- PROFILE:START --> e <!-- PROFILE:END --> é substituído,
// então o resto do README pode ser editado à mão livremente.

import fs from "node:fs";

const USERNAME = process.env.GITHUB_USERNAME || "spaxh";
const TOKEN = process.env.GITHUB_TOKEN || "";
const README_PATH = "README.md";
const RECENT_REPOS = 6; // quantos repositórios mostrar em "mais recentes"
const MAX_LANGUAGES = 8;

const START = "<!-- PROFILE:START -->";
const END = "<!-- PROFILE:END -->";

const BIO = {
  name: "Spaxh",
  email: "hello@spaxh.ga",
  website: "https://spaxh.ga",
};

// Dependência (package.json) -> [categoria, nome exibido]
const DEPENDENCY_MAP = {
  react: ["frontend", "React"],
  "react-dom": ["frontend", "React"],
  next: ["frontend", "Next.js"],
  vue: ["frontend", "Vue"],
  nuxt: ["frontend", "Nuxt"],
  svelte: ["frontend", "Svelte"],
  "@angular/core": ["frontend", "Angular"],
  tailwindcss: ["frontend", "Tailwind CSS"],
  bootstrap: ["frontend", "Bootstrap"],
  sass: ["frontend", "Sass"],
  express: ["backend", "Express"],
  fastify: ["backend", "Fastify"],
  koa: ["backend", "Koa"],
  "@nestjs/core": ["backend", "NestJS"],
  "socket.io": ["backend", "Socket.IO"],
  "discord.js": ["backend", "discord.js"],
  graphql: ["backend", "GraphQL"],
  mongoose: ["databases", "MongoDB"],
  mongodb: ["databases", "MongoDB"],
  mysql: ["databases", "MySQL"],
  mysql2: ["databases", "MySQL"],
  pg: ["databases", "PostgreSQL"],
  sqlite3: ["databases", "SQLite"],
  "better-sqlite3": ["databases", "SQLite"],
  redis: ["databases", "Redis"],
  ioredis: ["databases", "Redis"],
  prisma: ["databases", "Prisma"],
  "@prisma/client": ["databases", "Prisma"],
  firebase: ["databases", "Firebase"],
  "@supabase/supabase-js": ["databases", "Supabase"],
  typescript: ["toolchains", "TypeScript"],
  vite: ["toolchains", "Vite"],
  webpack: ["toolchains", "Webpack"],
  "@babel/core": ["toolchains", "Babel"],
  eslint: ["toolchains", "ESLint"],
  prettier: ["toolchains", "Prettier"],
  jest: ["toolchains", "Jest"],
  vitest: ["toolchains", "Vitest"],
  electron: ["toolchains", "Electron"],
  "johnny-five": ["iot", "Johnny-Five"],
  serialport: ["iot", "SerialPort"],
  mqtt: ["iot", "MQTT"],
};

// Arquivos na raiz do repositório -> [categoria, nome exibido]
const FILE_MAP = {
  Dockerfile: ["devOps", "Docker"],
  "docker-compose.yml": ["devOps", "Docker"],
  "docker-compose.yaml": ["devOps", "Docker"],
  ".github": ["devOps", "GitHub Actions"],
  ".gitlab-ci.yml": ["devOps", "GitLab CI"],
  "vercel.json": ["hosting", "Vercel"],
  "netlify.toml": ["hosting", "Netlify"],
  "firebase.json": ["hosting", "Firebase"],
  Procfile: ["hosting", "Heroku"],
  "fly.toml": ["hosting", "Fly.io"],
  "railway.json": ["hosting", "Railway"],
  ".vscode": ["editors", "VS Code"],
  ".idea": ["editors", "JetBrains"],
  "platformio.ini": ["iot", "PlatformIO"],
};

const CATEGORIES = [
  "frontend",
  "backend",
  "databases",
  "devOps",
  "toolchains",
  "hosting",
  "operatingSystems",
  "iot",
  "editors",
];

async function gh(path, { allow404 = false } = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": `${USERNAME}-profile-readme`,
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (allow404 && (res.status === 404 || res.status === 409)) return null; // 409 = repo vazio
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} em ${path}: ${await res.text()}`);
  }
  return res.json();
}

async function getRepos() {
  const repos = [];
  for (let page = 1; ; page++) {
    const batch = await gh(`/users/${USERNAME}/repos?per_page=100&page=${page}&type=owner`);
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  // Ignora forks e repositórios arquivados; mais recentes primeiro.
  return repos
    .filter((r) => !r.fork && !r.archived)
    .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
}

async function getLanguages(repos) {
  const stats = {};
  for (const repo of repos) {
    const data = (await gh(`/repos/${repo.full_name}/languages`, { allow404: true })) || {};
    for (const [lang, bytes] of Object.entries(data)) {
      stats[lang] = (stats[lang] || 0) + bytes;
    }
  }
  return Object.keys(stats)
    .sort((a, b) => stats[b] - stats[a])
    .slice(0, MAX_LANGUAGES);
}

async function detectTools(repos) {
  const tools = Object.fromEntries(CATEGORIES.map((c) => [c, new Set()]));
  const add = ([category, name]) => tools[category].add(name);

  for (const repo of repos) {
    const contents = await gh(`/repos/${repo.full_name}/contents/`, { allow404: true });
    if (!Array.isArray(contents)) continue;

    for (const entry of contents) {
      if (FILE_MAP[entry.name]) add(FILE_MAP[entry.name]);
    }

    if (contents.some((e) => e.name === "package.json")) {
      add(["toolchains", "Node.js"]);
      const file = await gh(`/repos/${repo.full_name}/contents/package.json`, { allow404: true });
      if (file?.content) {
        try {
          const pkg = JSON.parse(Buffer.from(file.content, "base64").toString());
          const deps = { ...pkg.dependencies, ...pkg.devDependencies };
          for (const dep of Object.keys(deps)) {
            if (DEPENDENCY_MAP[dep]) add(DEPENDENCY_MAP[dep]);
          }
        } catch {
          console.warn(`package.json inválido em ${repo.full_name}, ignorando.`);
        }
      }
    }
  }

  return Object.fromEntries(CATEGORIES.map((c) => [c, [...tools[c]].sort()]));
}

const list = (arr) => (arr.length ? `[${arr.map((v) => JSON.stringify(v)).join(", ")}]` : "[]");

function render({ languages, tools, repos }) {
  const pad = (key) => key.padEnd(16);
  const skills = [["languages", languages], ...CATEGORIES.map((c) => [c, tools[c]])]
    .map(([key, value]) => `  ${pad(key)} = ${list(value)};`)
    .join("\n");

  const recent = repos
    .slice(0, RECENT_REPOS)
    .map((r) => {
      const desc = r.description ? ` — ${r.description}` : "";
      const lang = r.language ? ` \`${r.language}\`` : "";
      return `- [${r.name}](${r.html_url})${lang}${desc}`;
    })
    .join("\n");

  const updatedAt = new Date().toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });

  return `${START}
\`\`\`js
import Profile from "${USERNAME}";

class Bio extends Profile {
  name    = "${BIO.name}";
  email   = "${BIO.email}";
  website = "${BIO.website}";
}

class Skills extends Profile {
${skills}
}
\`\`\`

## 📌 Meus repositórios mais recentes:
${recent || "_Nenhum repositório público ainda._"}

<sub>Atualizado automaticamente em ${updatedAt} (horário de Brasília).</sub>
${END}`;
}

async function main() {
  const repos = await getRepos();
  const [languages, tools] = await Promise.all([getLanguages(repos), detectTools(repos)]);
  const block = render({ languages, tools, repos });

  const current = fs.existsSync(README_PATH) ? fs.readFileSync(README_PATH, "utf8") : "";
  const start = current.indexOf(START);
  const end = current.indexOf(END);

  const next =
    start !== -1 && end > start
      ? current.slice(0, start) + block + current.slice(end + END.length)
      : `${block}\n`; // README sem marcadores: recria do zero

  fs.writeFileSync(README_PATH, next);
  console.log(`README atualizado: ${repos.length} repositórios, ${languages.length} linguagens.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1); // falha o workflow em vez de commitar um README quebrado
});
