import { defineConfig } from 'vite';
export default defineConfig({build:{outDir:'dist/preload',emptyOutDir:true,lib:{entry:'electron/preload.entry.cjs',formats:['cjs'],fileName:()=> 'index.cjs'},rollupOptions:{external:['electron']},minify:false}});
