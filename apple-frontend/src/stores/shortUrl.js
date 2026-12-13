import { ref } from 'vue'
import QRCode from 'qrcode'
import copy from 'copy-to-clipboard'
import entityService, { errorMessage } from '../services/entity.js'
import { extractUrl } from '../utils/extractUrl.js'

// 轻量全局状态：首页三件套共享（与旧实现同为模块级单例，行为保持一致）
const entity = ref(null)
const error = ref('')
// 请求进行中：旧实现没有这个状态，导致按钮无反馈且可重复提交
const loading = ref(false)

/**
 * 短链接状态与动作
 */
export function useShortUrl() {
    const clearError = () => {
        error.value = ''
    }

    const clearEntity = () => {
        entity.value = null
    }

    /**
     * 生成短链接：提取链接 → 校验 → 调 API → 生成二维码 → 自动复制
     *
     * @param {string} input 网址，或包含网址的分享文本
     * @returns {Promise<boolean>} 是否发起了生成请求（格式合法）
     */
    const generate = async input => {
        if (loading.value) {
            return false
        }

        clearError()
        clearEntity()

        // 支持直接粘贴「分享文本 + 链接」：提取第一个可缩短的地址
        const originUrl = extractUrl(input)
        if (originUrl === '') {
            error.value = '未找到可缩短的链接，请粘贴包含 http:// 或 https:// 网址的文本'

            return false
        }

        loading.value = true
        try {
            const res = await entityService.shortUrl(originUrl)
            const shortUrl = `${window.location.origin}/${res.code}`
            const qrcode = await QRCode.toDataURL(shortUrl, { errorCorrectionLevel: 'H' })
            entity.value = {
                originUrl,
                shortUrl,
                qrcode,
                code: res.code,
            }
            copy(shortUrl)

            return true
        } catch (err) {
            // 取后端的中文说明，而不是 axios 的英文提示
            error.value = errorMessage(err, '生成失败，请稍后再试')

            return true
        } finally {
            loading.value = false
        }
    }

    return { entity, error, loading, clearError, clearEntity, generate }
}
