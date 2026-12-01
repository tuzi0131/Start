import {defineConfig} from 'vite';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({plugins:[tailwindcss()],define:{__START_DEMO__:'false'},resolve:{alias:{'@':new URL('./src',import.meta.url).pathname}}});
