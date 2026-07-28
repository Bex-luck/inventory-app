const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST", "PUT", "DELETE"] }
});

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ===== 数据存储 (JSON 文件持久化) =====
const DB_FILE = path.join(__dirname, 'data.json');

const CATEGORIES = [
  { code: 'WJ', name: '文具',       icon: '✏️', cls: 'cat-wj' },
  { code: 'DZ', name: '电子产品',   icon: '💻', cls: 'cat-dz' },
  { code: 'ZY', name: '桌椅',       icon: '🪑', cls: 'cat-zy' },
  { code: 'HC', name: '办公耗材',   icon: '🖨️', cls: 'cat-hc' },
  { code: 'QJ', name: '清洁用品',   icon: '🧹', cls: 'cat-qj' },
  { code: 'AF', name: '安全防护',   icon: '🦺', cls: 'cat-af' },
  { code: 'CW', name: '茶水间用品', icon: '☕', cls: 'cat-cw' },
  { code: 'WL', name: '网络设备',   icon: '📡', cls: 'cat-wl' },
];

function seedData() {
  return [
    { id:'WJ-001', name:'黑色中性笔',     category:'WJ', stock:120, unit:'支', minStock:50, price:2.5,  location:'3楼文具柜A-1', remark:'晨光 0.5mm' },
    { id:'WJ-002', name:'A4笔记本',       category:'WJ', stock:35,  unit:'本', minStock:30, price:8.0,  location:'3楼文具柜A-2', remark:'' },
    { id:'WJ-003', name:'文件夹',         category:'WJ', stock:8,   unit:'个', minStock:20, price:5.0,  location:'3楼文具柜B-1', remark:'库存不足' },
    { id:'DZ-001', name:'笔记本电脑',     category:'DZ', stock:15,  unit:'台', minStock:5,  price:5500, location:'IT资产室',     remark:'ThinkPad T14' },
    { id:'DZ-002', name:'27寸显示器',     category:'DZ', stock:6,   unit:'台', minStock:3,  price:1800, location:'IT资产室',     remark:'' },
    { id:'DZ-003', name:'投影仪',         category:'DZ', stock:2,   unit:'台', minStock:2,  price:3200, location:'会议室1',       remark:'Epson CB-X06' },
    { id:'ZY-001', name:'办公桌',         category:'ZY', stock:20,  unit:'张', minStock:5,  price:800,  location:'仓库B区',       remark:'1.4m 钢木结构' },
    { id:'ZY-002', name:'人体工学椅',     category:'ZY', stock:12,  unit:'把', minStock:5,  price:650,  location:'仓库B区',       remark:'' },
    { id:'ZY-003', name:'文件柜',         category:'ZY', stock:4,   unit:'个', minStock:3,  price:420,  location:'仓库B区',       remark:'四抽铁皮柜' },
    { id:'HC-001', name:'A4打印纸',       category:'HC', stock:50,  unit:'箱', minStock:10, price:120,  location:'仓库A区',       remark:'70g 500张/包' },
    { id:'HC-002', name:'黑色墨盒',       category:'HC', stock:3,   unit:'个', minStock:8,  price:180,  location:'仓库A区',       remark:'HP 88A 兼容墨盒' },
    { id:'QJ-001', name:'垃圾袋',         category:'QJ', stock:40,  unit:'卷', minStock:15, price:6,    location:'保洁间',       remark:'' },
    { id:'AF-001', name:'灭火器',         category:'AF', stock:8,   unit:'个', minStock:4,  price:85,   location:'各楼层走廊',    remark:'干粉 4kg' },
    { id:'AF-002', name:'急救箱',         category:'AF', stock:3,   unit:'个', minStock:2,  price:150,  location:'前台',         remark:'' },
    { id:'CW-001', name:'咖啡机',         category:'CW', stock:2,   unit:'台', minStock:1,  price:899,  location:'茶水间',       remark:'全自动' },
    { id:'WL-001', name:'企业级路由器',   category:'WL', stock:4,   unit:'台', minStock:2,  price:680,  location:'IT机房',       remark:'华为 AR6280' },
  ];
}

function loadData() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : seedData();
  } catch {
    const seed = seedData();
    saveData(seed);
    return seed;
  }
}

function saveData(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ===== 编号生成 =====
function generateId(category, items) {
  const prefix = category + '-';
  let maxNum = 0;
  items.forEach(it => {
    if (it.id && it.id.startsWith(prefix)) {
      const num = parseInt(it.id.slice(prefix.length));
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
  });
  return prefix + String(maxNum + 1).padStart(3, '0');
}

// ===== REST API =====

// 获取所有物资
app.get('/api/items', (req, res) => {
  res.json(loadData());
});

// 获取分类配置
app.get('/api/categories', (req, res) => {
  res.json(CATEGORIES);
});

// 添加物资
app.post('/api/items', (req, res) => {
  const items = loadData();
  const { name, category, stock, unit, minStock, price, location, remark } = req.body;

  if (!category || !name || !unit) {
    return res.status(400).json({ error: '分类、名称、单位为必填项' });
  }

  const id = generateId(category, items);
  const newItem = {
    id,
    name: String(name).trim(),
    category,
    stock: parseInt(stock) || 0,
    unit: String(unit).trim(),
    minStock: parseInt(minStock) || 0,
    price: parseFloat(price) || 0,
    location: String(location || '').trim(),
    remark: String(remark || '').trim(),
    createdAt: new Date().toISOString()
  };

  items.push(newItem);
  saveData(items);
  io.emit('itemsUpdated', items);
  res.json(newItem);
});

// 修改物资
app.put('/api/items/:id', (req, res) => {
  const items = loadData();
  const idx = items.findIndex(it => it.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: '物资不存在' });

  const { name, stock, unit, minStock, price, location, remark } = req.body;
  items[idx] = {
    ...items[idx],
    name: String(name || items[idx].name).trim(),
    stock: parseInt(stock) !== undefined ? parseInt(stock) : items[idx].stock,
    unit: String(unit || items[idx].unit).trim(),
    minStock: parseInt(minStock) !== undefined ? parseInt(minStock) : items[idx].minStock,
    price: price !== undefined ? parseFloat(price) || 0 : items[idx].price,
    location: String(location || '').trim(),
    remark: String(remark || '').trim(),
    updatedAt: new Date().toISOString()
  };

  saveData(items);
  io.emit('itemsUpdated', items);
  res.json(items[idx]);
});

// 调整库存
app.patch('/api/items/:id/stock', (req, res) => {
  const items = loadData();
  const item = items.find(it => it.id === req.params.id);
  if (!item) return res.status(404).json({ error: '物资不存在' });

  const { stock } = req.body;
  item.stock = Math.max(0, parseInt(stock) || 0);
  saveData(items);
  io.emit('itemsUpdated', items);
  res.json(item);
});

// 删除物资
app.delete('/api/items/:id', (req, res) => {
  let items = loadData();
  const item = items.find(it => it.id === req.params.id);
  if (!item) return res.status(404).json({ error: '物资不存在' });

  items = items.filter(it => it.id !== req.params.id);
  saveData(items);
  io.emit('itemsUpdated', items);
  res.json({ success: true });
});

// ===== Socket.io 实时同步 =====
io.on('connection', (socket) => {
  console.log('用户已连接:', socket.id);
  // 新用户连接时推送当前数据
  socket.emit('itemsUpdated', loadData());

  socket.on('disconnect', () => {
    console.log('用户已断开:', socket.id);
  });
});

// ===== 启动服务器 =====
const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n📦 物资统计管理系统已启动`);
  console.log(`\n   本机访问:  http://localhost:${PORT}`);
  console.log(`   局域网访问: http://${getLocalIP()}:${PORT}`);
  console.log(`\n   手机和同事在同一WiFi下，用局域网地址即可访问\n`);
});

function getLocalIP() {
  const os = require('os');
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}
