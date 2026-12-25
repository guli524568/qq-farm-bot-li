<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import api, { getApiErrorMessage } from '@/api'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'

const router = useRouter()

const form = reactive({
  username: '',
  password: '',
  confirmPassword: '',
  cardCode: '',
})

const loading = ref(false)
const checkingStatus = ref(true)
const error = ref('')
const allowRegistration = ref(true)

const canSubmit = computed(() => {
  return Boolean(
    form.username.trim()
    && form.password
    && form.confirmPassword
    && form.cardCode.trim()
    && allowRegistration.value
    && !loading.value
    && !checkingStatus.value,
  )
})

onMounted(async () => {
  try {
    const res = await api.get('/api/auth/registration-status', { skipAuthRedirect: true } as any)
    allowRegistration.value = res.data?.data?.allowRegistration !== false
  } catch {
    allowRegistration.value = true
  } finally {
    checkingStatus.value = false
  }
})

async function handleRegister() {
  error.value = ''
  const username = form.username.trim()
  if (!/^[A-Za-z0-9_]{3,32}$/.test(username)) {
    error.value = '用户名需为 3-32 位字母、数字或下划线'
    return
  }
  if (form.password.length < 6) {
    error.value = '密码长度至少 6 位'
    return
  }
  if (form.password !== form.confirmPassword) {
    error.value = '两次输入的密码不一致'
    return
  }
  const code = form.cardCode.trim()
  if (!code) {
    error.value = '请输入注册时间卡密'
    return
  }

  loading.value = true
  try {
    const res = await api.post(
      '/api/auth/register',
      {
        username,
        password: form.password,
        cardCode: code,
      },
      { skipAuthRedirect: true } as any,
    )

    const data = res.data?.data
    if (data?.token) {
      localStorage.setItem('token', data.token)
    }
    router.push('/')
  } catch (err: any) {
    error.value = getApiErrorMessage(err, '注册失败，请检查卡密是否有效')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-glow" />
    <BaseCard class="auth-card" elevated>
      <div class="auth-brand">
        <div class="auth-logo">
          <span class="i-carbon-sprout" />
        </div>
        <h1>创建账号</h1>
        <p>使用时间卡密注册，开启专属农场托管</p>
      </div>

      <div v-if="checkingStatus" class="status-tip">
        正在检查注册状态…
      </div>

      <div v-else-if="!allowRegistration" class="closed-box">
        <span class="i-carbon-locked text-3xl" />
        <h2>暂未开放注册</h2>
        <p>管理员当前已关闭新用户注册，请稍后再试或联系管理员。</p>
        <BaseButton variant="secondary" class="w-full" @click="router.push('/login')">
          返回登录
        <BaseButton>
      </div>

      <form v-else class="auth-form" @submit.prevent="handleRegister">
        <div v-if="error" class="error-banner">
          <span class="i-carbon-warning" />
          <span>{{ error }}</span>
        </div>

        <div class="field">
          <label>用户名</label>
          <BaseInput
            v-model="form.username"
            placeholder="3-32 位字母、数字或下划线"
            autocomplete="username"
            :disabled="loading"
          />
        </div>

        <div class="field">
          <label>登录密码</label>
          <BaseInput
            v-model="form.password"
            type="password"
            placeholder="至少 6 位"
            autocomplete="new-password"
            :disabled="loading"
          />
        </div>

        <div class="field">
          <label>确认密码</label>
          <BaseInput
            v-model="form.confirmPassword"
            type="password"
            placeholder="再次输入密码"
            autocomplete="new-password"
            :disabled="loading"
          />
        </div>

        <div class="field">
          <label>时间卡密</label>
          <BaseInput
            v-model="form.cardCode"
            placeholder="输入注册时间卡密，例如 QF-XXXX-XXXX-XXXX"
            :disabled="loading"
          />
          <p class="field-hint">
            新用户注册需使用时间卡密，有效期与初始账号配额由卡密决定。
          </p>
        </div>

        <BaseButton
          variant="primary"
          size="lg"
          class="w-full"
          type="submit"
          :loading="loading"
          :disabled="!canSubmit"
        >
          {{ loading ? '注册中…' : '立即注册' }}
        </BaseButton>

        <div class="auth-footer">
          <span>已有账号？</span>
          <a href="#/login" @click.prevent="router.push('/login')">直接登录</a>
        </div>
      </form>
    </BaseCard>
  </div>
</template>

<style scoped>
.auth-page {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px 16px;
  background: var(--bg-primary, #f4f7fb);
  overflow: hidden;
}

.auth-glow {
  position: absolute;
  top: -20%;
  left: 50%;
  width: 720px;
  height: 720px;
  transform: translateX(-50%);
  background: radial-gradient(circle, rgba(59, 130, 246, 0.12), transparent 65%);
  pointer-events: none;
}

.auth-card {
  position: relative;
  width: 100%;
  max-width: 420px;
  padding: 32px 28px;
  border-radius: 20px;
}

.auth-brand {
  text-align: center;
  margin-bottom: 24px;
}

.auth-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: rgba(37, 99, 235, 0.1);
  color: #2563eb;
  font-size: 28px;
  margin-bottom: 14px;
}

.auth-brand h1 {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 6px;
}

.auth-brand p {
  font-size: 13px;
  color: var(--text-secondary);
  margin: 0;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 7px;
}

.field-hint {
  margin: 6px 0 0;
  font-size: 11px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.error-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(239, 68, 68, 0.1);
  color: #dc2626;
  font-size: 12px;
}

.status-tip {
  text-align: center;
  color: var(--text-secondary);
  font-size: 13px;
  padding: 16px 0;
}

.closed-box {
  text-align: center;
  padding: 12px 0 4px;
  color: var(--text-secondary);
}

.closed-box h2 {
  margin: 12px 0 8px;
  font-size: 17px;
  color: var(--text-primary);
}

.closed-box p {
  margin: 0 0 20px;
  font-size: 13px;
  line-height: 1.6;
}

.auth-footer {
  display: flex;
  justify-content: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-secondary);
}

.auth-footer a {
  color: #2563eb;
  font-weight: 600;
  text-decoration: none;
}

.auth-footer a:hover {
  text-decoration: underline;
}
</style>
