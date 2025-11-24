# Fix PM2 Warnings

The warning is because PM2 might be running cached code. Do this:

## 1. Stop PM2 Completely

```bash
pm2 delete jtt808-server
# or
pm2 delete all
```

## 2. Verify Files Are Updated

Make sure all protocol files are `.mjs`:
```bash
ls -la src/protocol/
# Should show: *.mjs files, NO .js files
```

## 3. Restart Fresh

```bash
pm2 start src/server.mjs --name jtt808-server
pm2 logs jtt808-server
```

## 4. If Still Getting Warnings

Clear PM2 cache and restart:
```bash
pm2 kill
pm2 start src/server.mjs --name jtt808-server
```

## Verify package.json Has:

```json
{
  "type": "module"
}
```

If the warning persists, it means the files on the server haven't been updated. Make sure you've uploaded all the `.mjs` files to the server.

