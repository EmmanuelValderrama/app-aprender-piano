import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vite'

// El micrófono solo funciona con HTTPS, también al abrir la página desde la
// tablet en la red local. El certificado es autofirmado: el navegador avisa.
export default defineConfig({ plugins: [basicSsl()] })
