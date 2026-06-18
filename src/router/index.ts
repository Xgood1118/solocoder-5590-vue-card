import { createRouter, createWebHistory } from 'vue-router'
import Dashboard from '@/pages/Dashboard.vue'
import DecksPage from '@/pages/DecksPage.vue'
import DeckDetail from '@/pages/DeckDetail.vue'
import ReviewSession from '@/pages/ReviewSession.vue'
import CardEditor from '@/pages/CardEditor.vue'
import SettingsPage from '@/pages/SettingsPage.vue'
import ImportPage from '@/pages/ImportPage.vue'

const routes = [
  {
    path: '/',
    name: 'dashboard',
    component: Dashboard,
    meta: { title: '仪表盘' },
  },
  {
    path: '/decks',
    name: 'decks',
    component: DecksPage,
    meta: { title: '卡组' },
  },
  {
    path: '/decks/:id',
    name: 'deck-detail',
    component: DeckDetail,
    meta: { title: '卡组详情' },
  },
  {
    path: '/review/:deckId?',
    name: 'review',
    component: ReviewSession,
    meta: { title: '复习' },
  },
  {
    path: '/decks/:deckId/cards/new',
    name: 'card-new',
    component: CardEditor,
    meta: { title: '新建卡片' },
  },
  {
    path: '/decks/:deckId/cards/:cardId/edit',
    name: 'card-edit',
    component: CardEditor,
    meta: { title: '编辑卡片' },
  },
  {
    path: '/decks/:deckId/import',
    name: 'import',
    component: ImportPage,
    meta: { title: '批量导入' },
  },
  {
    path: '/settings',
    name: 'settings',
    component: SettingsPage,
    meta: { title: '设置' },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, _from, next) => {
  const title = to.meta?.title as string
  if (title) {
    document.title = `${title} - 间隔重复卡片`
  }
  next()
})

export default router
