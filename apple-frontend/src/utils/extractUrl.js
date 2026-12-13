/**
 * 从分享文本中提取第一个可缩短的链接。
 *
 * 典型场景：聊天软件/相册分享出来的一整段中文，例如
 * 「飞牛相册分享【2026-12-13 分享】，点击链接可浏览相册：https://share.fnnas.net/s/ad194a8396784」
 * 用户直接粘贴整段，提取其中的网址再生成短链。
 *
 * 规则：
 * - 只认 http://、https:// 以及 www. 开头的地址（www. 自动补 https://）；
 * - 遇到空白、尖括号、引号、中文/全角标点、汉字即视为链接结束；
 * - 去掉链接末尾多余的英文标点与不成对的右括号，保留成对括号
 *   （维基百科这类 `.../Foo_(bar)` 的地址不会被截断）；
 * - 解析失败、协议不是 http(s) 或没有主机名时返回空串。
 */

// 链接内不允许出现的字符（汉字、中文/全角标点、通用标点如弯引号与省略号都要截断，
// 避免把紧随其后的说明吞进 URL）
const TERMINATORS = '[^\\s<>"\'`\\u2000-\\u206f\\u3000-\\u303f\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef]'
const URL_PATTERN = new RegExp(`(?:https?:\\/\\/|www\\.)${TERMINATORS}+`, 'i')
// 括号不在这里处理：交给 trimUnbalancedBrackets，成对的右括号必须保留
const TRAILING_PUNCTUATION = /[.,;:!?'"`|]+$/
const BRACKET_PAIRS = [['(', ')'], ['[', ']'], ['{', '}']]

/**
 * @param {string} value
 * @param {string} char
 */
function countOf(value, char) {
    return value.split(char).length - 1
}

/**
 * 反复去掉末尾「多于左括号」的右括号。
 *
 * @param {string} value
 */
function trimUnbalancedBrackets(value) {
    let result = value

    for (const [open, close] of BRACKET_PAIRS) {
        while (result.endsWith(close) && countOf(result, close) > countOf(result, open)) {
            result = result.slice(0, -1)
        }
    }

    return result
}

/**
 * @param {unknown} text
 * @returns {string} 提取到的链接；未找到返回空串
 */
export function extractUrl(text) {
    if (typeof text !== 'string') {
        return ''
    }

    const match = text.match(URL_PATTERN)
    if (!match) {
        return ''
    }

    let candidate = match[0]
    if (/^www\./i.test(candidate)) {
        candidate = `https://${candidate}`
    }

    // 尾部标点与括号可能交替出现（如 `https://x.com/a).`），循环清理到稳定
    let previous = ''
    while (previous !== candidate) {
        previous = candidate
        candidate = trimUnbalancedBrackets(candidate.replace(TRAILING_PUNCTUATION, ''))
    }

    try {
        const parsed = new URL(candidate)
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.hostname === '') {
            return ''
        }

        return candidate
    } catch {
        return ''
    }
}
