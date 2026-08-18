/**
 * Netlify 云函数：DeepSeek 代理
 * 前端只把 { sys, user, model } 发过来，本函数携带服务端环境变量
 * DEEPSEEK_API_KEY 去调用 DeepSeek，再把结果回传。Key 永不进前端。
 */
exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json'
  };

  // 预检请求（CORS）
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: '只支持 POST' }) };
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: '服务器未配置 DEEPSEEK_API_KEY 环境变量' }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: '请求体 JSON 格式错误' }) };
  }

  const sys = body.sys;
  const user = body.user;
  if (!sys || !user) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: '缺少 sys 或 user 字段' }) };
  }

  try {
    const resp = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model: body.model || 'deepseek-chat',
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: user }
        ],
        temperature: 0.8
      })
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return { statusCode: resp.status, headers, body: JSON.stringify({ error: '上游接口错误: ' + errText }) };
    }

    const data = await resp.json();
    const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    return { statusCode: 200, headers, body: JSON.stringify({ text: text || '' }) };
  } catch (e) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: '函数执行错误: ' + e.message }) };
  }
};
