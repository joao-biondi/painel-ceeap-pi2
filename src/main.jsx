import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import PainelApp from './painel-app'
import { usandoFirestore } from './lib/repositorios'
import { entrarAnonimo } from './lib/auth'

function montar() {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <PainelApp />
    </StrictMode>,
  )
}

async function iniciar() {
  const params = new URLSearchParams(window.location.search)
  if (usandoFirestore && params.get('tab') === 'portal') {
    try {
      await entrarAnonimo()
    } catch (erro) {
      console.error('Falha ao abrir a sessão do portal da escola', erro)
    }
  }
  montar()
}

iniciar()
