# 自托管依赖包

本目录存放后端运行所需的 Python wheel 依赖，`启动.bat` 会优先从这里离线安装，不需要访问 PyPI。

- 适用环境：Windows x64 + Python 3.12
- 依赖版本由 `../requirements.txt` 约束
- 如果 Python 版本或平台不匹配，`启动.bat` 会自动回退为在线安装

重新生成：

```bash
cd server
python -m pip download -r requirements.txt -d wheels --only-binary=:all:
```

如果更换了 Python 版本，建议删除旧 wheels 后重新下载。
