import { defineConfig } from "vite";

const repositoryName = process.env.GITHUB_REPOSITORY?.split("/").at(-1);
const base = repositoryName ? `/${repositoryName}/` : "/";

export default defineConfig({ base });
