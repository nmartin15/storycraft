# PowerShell Command Reference

PowerShell uses different syntax than Unix shells. Here are the correct commands:

## Common Commands

### Starting the Server

**PowerShell:**
```powershell
cd backend; npm run dev
```

**Unix/Mac/Bash:**
```bash
cd backend && npm run dev
```

### Running Tests

**PowerShell:**
```powershell
cd backend; npm run test:sse
```

**Unix/Mac/Bash:**
```bash
cd backend && npm run test:sse
```

### Installing Dependencies

**PowerShell:**
```powershell
cd backend; npm install
```

**Unix/Mac/Bash:**
```bash
cd backend && npm install
```

## Key Differences

- **PowerShell**: Uses `;` to chain commands
- **Unix/Bash**: Uses `&&` to chain commands
- **PowerShell**: Case-insensitive (mostly)
- **PowerShell**: Uses backslash `\` for paths (though forward slash `/` also works)

## Quick Reference

| Action | PowerShell | Unix/Bash |
|--------|-----------|-----------|
| Chain commands | `;` | `&&` |
| Change directory | `cd backend` | `cd backend` |
| Run command | `npm run dev` | `npm run dev` |
| Combined | `cd backend; npm run dev` | `cd backend && npm run dev` |

