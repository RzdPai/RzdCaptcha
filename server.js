const express = require('express');
const crypto = require('crypto');
const { Jimp } = require('jimp');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
});

const captchaStore = new Map();

const RG_TEXT = [0xDC4632FF, 0xE2673BFF, 0xCC3925FF];
const RG_BG = [0x1E9B62FF, 0x28A570FF, 0x158C52FF];
const BY_TEXT = [0x1E40DCFF, 0x2050E0FF, 0x1530C8FF];
const BY_BG = [0xE2A032FF, 0xEAB54BFF, 0xD89220FF];

const PAIRS = [
    { a: '7', b: '1' }, { a: '4', b: '1' }, { a: '8', b: '3' }, { a: '9', b: '3' }, { a: '8', b: '0' }
];

const PATTERNS = {
    '0': [[0,0,0,1,1,1,0,0],[0,0,1,1,0,1,1,0],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,0,1,1,0,1,1,0],[0,0,0,1,1,1,0,0]],
    '1': [[0,0,0,0,0,0,0,0],[0,0,0,0,0,1,1,0],[0,0,0,0,1,1,1,0],[0,0,0,0,0,1,1,0],[0,0,0,0,0,1,1,0],[0,0,0,0,0,1,1,0],[0,0,0,0,0,1,1,0],[0,0,0,0,0,1,1,0],[0,0,0,0,0,1,1,0],[0,0,0,0,0,1,1,0],[0,0,1,1,1,1,1,1]],
    '3': [[0,0,1,1,1,1,1,0],[0,1,1,0,0,0,1,1],[0,0,0,0,0,0,1,1],[0,0,0,0,0,1,1,0],[0,0,0,1,1,1,0,0],[0,0,0,0,0,1,1,0],[0,0,0,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,0,1,1,1,1,1,0],[0,0,0,0,0,0,0,0]],
    '4': [[0,0,0,0,0,1,1,0],[0,0,0,0,1,1,1,0],[0,0,0,1,1,0,1,1],[0,0,1,1,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,0,0,0,0,1,1],[1,1,1,1,1,1,1,1],[0,0,0,0,0,0,1,1],[0,0,0,0,0,0,1,1],[0,0,0,0,0,0,1,1],[0,0,0,0,0,0,1,1]],
    '7': [[0,1,1,1,1,1,1,0],[0,1,1,0,0,0,1,1],[0,0,0,0,0,0,1,1],[0,0,0,0,0,1,1,0],[0,0,0,0,1,1,0,0],[0,0,0,1,1,0,0,0],[0,0,1,1,0,0,1,1],[0,0,1,0,0,0,1,1],[0,0,1,0,0,0,1,1],[0,0,1,0,0,0,1,1],[0,0,1,0,0,0,1,1]],
    '8': [[0,0,1,1,1,1,1,0],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,0,1,1,0,1,1,0],[0,0,0,1,1,1,0,0],[0,0,1,1,0,1,1,0],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,0,1,1,1,1,1,0]],
    '9': [[0,0,1,1,1,1,1,0],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,1,1,0,0,1,1,1],[0,0,1,1,1,1,1,1],[0,0,0,0,0,0,1,1],[0,0,0,0,0,0,1,1],[0,1,1,0,0,0,1,1],[0,0,1,1,1,1,1,0],[0,0,0,0,0,0,0,0]]
};

function setPixelSafe(image, color, x, y) {
    const { width, height, data } = image.bitmap;
    const rx = Math.round(x), ry = Math.round(y);
    if (rx < 0 || rx >= width || ry < 0 || ry >= height) return;
    const idx = (ry * width + rx) * 4;
    data[idx] = (color >>> 24) & 0xff;
    data[idx + 1] = (color >>> 16) & 0xff;
    data[idx + 2] = (color >>> 8) & 0xff;
    data[idx + 3] = color & 0xff;
}

function drawHexDot(image, cx, cy, radius, color) {
    const r2 = radius * radius;
    for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
            if (dx*dx + dy*dy <= r2) setPixelSafe(image, color, cx + dx, cy + dy);
        }
    }
}

app.get('/api/challenge', async (req, res) => {
    try {
        let answerNormal = '';
        let answerProtan = '';
        for(let i=0; i<4; i++) {
            const pair = PAIRS[Math.floor(Math.random() * PAIRS.length)];
            answerNormal += pair.a;
            answerProtan += pair.b;
        }

        const captchaId = crypto.randomBytes(16).toString('hex');
        captchaStore.set(captchaId, { answers: [answerNormal, answerProtan], expires: Date.now() + 5 * 60 * 1000 });

        const width = 640, height = 280;
        const finalImage = new Jimp({ width, height, color: 0xEAEAEAFF });
        const cellSize = 14, dotRadius = 5;
        const rowHeight = cellSize * Math.sqrt(3) / 2;
        const cols = 46, rows = 22;
        const offsetX = (width - cols * cellSize) / 2 + dotRadius;
        const offsetY = (height - rows * rowHeight) / 2 + dotRadius;
        const maskRG = Array.from({ length: rows }, () => Array(cols).fill(false));
        const maskBY = Array.from({ length: rows }, () => Array(cols).fill(false));
        const startRow = Math.floor((rows - 11) / 2);
        const startCol = Math.floor((cols - (4 * 8 + 3 * 3)) / 2);

        for (let i = 0; i < 4; i++) {
            const patA = PATTERNS[answerNormal[i]];
            const patB = PATTERNS[answerProtan[i]];
            const colOffset = startCol + i * (8 + 3);
            for (let r = 0; r < 11; r++) {
                for (let c = 0; c < 8; c++) {
                    const gridR = startRow + r, gridC = colOffset + c;
                    if (gridR >= 0 && gridR < rows && gridC >= 0 && gridC < cols) {
                        if (patA[r][c] === 1) maskRG[gridR][gridC] = true;
                        if (patB[r][c] === 1) maskBY[gridR][gridC] = true;
                    }
                }
            }
        }

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const isRG = maskRG[r][c], isBY = maskBY[r][c];
                let color;
                if (isRG && isBY) color = Math.random() < 0.5 ? RG_TEXT[Math.floor(Math.random() * 3)] : BY_TEXT[Math.floor(Math.random() * 3)];
                else if (isRG) color = RG_TEXT[Math.floor(Math.random() * 3)];
                else if (isBY) color = BY_TEXT[Math.floor(Math.random() * 3)];
                else color = Math.random() < 0.5 ? RG_BG[Math.floor(Math.random() * 3)] : BY_BG[Math.floor(Math.random() * 3)];
                
                const cx = offsetX + c * cellSize + (r % 2 === 1 ? cellSize / 2 : 0);
                const cy = offsetY + r * rowHeight;
                drawHexDot(finalImage, cx, cy, dotRadius, color);
            }
        }

        const buffer = await finalImage.getBuffer('image/png');
        const base64 = buffer.toString('base64');
        res.json({
            captchaId: captchaId,
            image: `data:image/png;base64,${base64}`,
            question: '请输入图中的 4 位数字'
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: '生成验证码失败' });
    }
});

app.post('/api/verify', (req, res) => {
    const { input, captchaId } = req.body;
    const userAnswer = String(input).trim();

    if (!captchaId || userAnswer.length !== 4 || isNaN(Number(userAnswer))) {
        return res.json({ success: false, message: '输入无效' });
    }

    const record = captchaStore.get(captchaId);

    if (!record || record.expires < Date.now()) {
        captchaStore.delete(captchaId);
        return res.json({ success: false, message: '验证码已过期，请刷新' });
    }

    captchaStore.delete(captchaId);

    if (record.answers.includes(userAnswer)) {
        return res.json({ success: true, message: '验证通过！' });
    } else {
        return res.json({ success: false, message: '数字错误，请重试' });
    }
});

app.listen(PORT, () => console.log(`所有系统全部启动启动启动，还有这个: http://localhost:${PORT}`));