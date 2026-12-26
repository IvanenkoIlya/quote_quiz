import { createApp } from 'vue'
import App from './App.vue'
import { installArrowNavigation } from './lib/arrow-nav'
import './style.css'

installArrowNavigation()
createApp(App).mount('#app')
