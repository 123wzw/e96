const express = require('express');
const app = express();
const PORT = 3000;

app.use(express.json());

let rules = [];
let deviceData = {
  temperature: 25,
  humidity: 50
};

const operators = {
  '>': (value, threshold) => value > threshold,
  '<': (value, threshold) => value < threshold,
  '>=': (value, threshold) => value >= threshold,
  '<=': (value, threshold) => value <= threshold,
  '==': (value, threshold) => value === threshold,
  '!=': (value, threshold) => value !== threshold
};

function generateDeviceData() {
  deviceData = {
    temperature: parseFloat((Math.random() * 40 + 10).toFixed(2)),
    humidity: parseFloat((Math.random() * 60 + 20).toFixed(2))
  };
  console.log(`[设备数据] 温度: ${deviceData.temperature}°C, 湿度: ${deviceData.humidity}%`);
  checkRules(deviceData);
}

function checkRules(data) {
  const now = Date.now();
  const triggeredRules = [];
  
  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    const value = data[rule.metric];
    
    if (value === undefined || !operators[rule.operator]) {
      continue;
    }
    
    const isTriggered = operators[rule.operator](value, rule.threshold);
    
    if (isTriggered) {
      const cooldownMs = (rule.cooldown || 0) * 1000;
      const lastTriggered = rule.lastTriggered || 0;
      
      if (now - lastTriggered >= cooldownMs) {
        rule.lastTriggered = now;
        triggeredRules.push({
          index: i + 1,
          rule: rule,
          value: value
        });
      }
    }
  }
  
  if (triggeredRules.length > 0) {
    triggeredRules.forEach(item => {
      const cooldownInfo = item.rule.cooldown ? ` (静默期: ${item.rule.cooldown}s)` : '';
      console.log('\x1b[31m[告警触发 #%d] %s %s %s | 当前值: %s%s\x1b[0m',
        item.index,
        item.rule.metric,
        item.rule.operator,
        item.rule.threshold,
        item.value,
        cooldownInfo
      );
    });
  }
}

app.post('/api/rules', (req, res) => {
  const { metric, operator, threshold, cooldown } = req.body;
  
  if (!metric || !operator || threshold === undefined) {
    return res.status(400).json({ error: '缺少必要字段: metric, operator, threshold' });
  }
  
  if (!operators[operator]) {
    return res.status(400).json({ error: '不支持的操作符，支持: >, <, >=, <=, ==, !=' });
  }
  
  if (cooldown !== undefined && (typeof cooldown !== 'number' || cooldown < 0)) {
    return res.status(400).json({ error: 'cooldown 必须是非负数字（单位：秒）' });
  }
  
  const newRule = {
    id: Date.now(),
    metric,
    operator,
    threshold: parseFloat(threshold),
    lastTriggered: 0
  };
  
  if (cooldown !== undefined) {
    newRule.cooldown = cooldown;
  }
  
  rules.push(newRule);
  const cooldownInfo = cooldown !== undefined ? `, 静默期: ${cooldown}s` : '';
  console.log(`[规则添加] ${metric} ${operator} ${threshold}${cooldownInfo}`);
  res.status(201).json({ message: '规则添加成功', rule: newRule });
});

app.get('/api/rules', (req, res) => {
  res.json({ rules });
});

app.get('/api/device/current', (req, res) => {
  res.json(deviceData);
});

app.delete('/api/rules/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const initialLength = rules.length;
  rules = rules.filter(rule => rule.id !== id);
  
  if (rules.length < initialLength) {
    res.json({ message: '规则删除成功' });
  } else {
    res.status(404).json({ error: '规则不存在' });
  }
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  console.log('可用接口:');
  console.log('  POST /api/rules    - 添加规则');
  console.log('  GET  /api/rules    - 查看所有规则');
  console.log('  DELETE /api/rules/:id - 删除规则');
  console.log('  GET  /api/device/current - 查看当前设备数据');
  console.log('\n设备模拟器已启动，每3秒生成一次数据...\n');
  
  setInterval(generateDeviceData, 3000);
});
