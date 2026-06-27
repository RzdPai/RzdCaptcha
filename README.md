\# 等亮度抗AI验证码服务

一个基于Node.js和Express的后端验证码服务，从肉眼角度出发，就像色盲看不清石原氏图，让AI“看不清”图片

\## 特性

\- \*\*纯后端服务\*\*：不绑定静态前端文件，提供RESTful API供任意前端调用。

\- \*\*等亮度技术\*\*：使用相同亮度的红绿/蓝黄色彩对，增加AI识别难度。

\- \*\*双答案容错\*\*：每个验证码包含两个正确答案（正常视觉答案与特定色盲视角答案），提升无障碍体验。

\- \*\*跨域支持\*\*：默认开启CORS，支持前端跨域调用并携带Session。

\## 依赖

\- Node.js >= 14

\- express

\- express-session

\- jimp

\## 安装与运行

1\. 克隆或下载代码到本地。

2\. 安装依赖：

&#x20;  ```bash

&#x20;  npm install express express-session jimp

&#x20;  ```

3\. 启动后端服务：

&#x20;  ```bash

&#x20;  node server.js

&#x20;  ```



\## API 文档

\### 1. 获取验证码

\- \*\*路由\*\*: `GET /api/challenge`

\- \*\*描述\*\*: 生成一个新的验证码图片。验证码答案将保存在服务端Session中。

\- \*\*响应示例\*\*:

&#x20; ```json

&#x20; {

&#x20;   "captchaId": "session\_id\_xxx",

&#x20;   "image": "data:image/png;base64,iVBORw0KGgo...",

&#x20;   "question": "请输入图中的 4 位数字"

&#x20; }

&#x20; ```

\### 2. 验证输入

\- \*\*路由\*\*: `POST /api/verify`

\- \*\*描述\*\*: 提交用户输入的数字进行验证。需要携带获取验证码时的Session Cookie。

\- \*\*请求体\*\*:

&#x20; ```json

&#x20; {

&#x20;   "input": "1234"

&#x20; }

&#x20; ```

\- \*\*响应示例 (成功)\*\*:

&#x20; ```json

&#x20; {

&#x20;   "success": true,

&#x20;   "message": "验证通过！"

&#x20; }

&#x20; ```

\- \*\*响应示例 (失败)\*\*:

&#x20; ```json

&#x20; {

&#x20;   "success": false,

&#x20;   "message": "数字错误，请重试"

&#x20; }

&#x20; ```

\## 前端接入示例

项目附带 `index.html` 作为调用示例。该页面可以放置在系统任何位置甚至其他服务器上。

打开 `index.html`，确保其中的 `API\_BASE\_URL` 常量指向后端运行地址：

```javascript

const API\_BASE\_URL = 'http://localhost:3000';

```

