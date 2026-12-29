# Connect your AI to Velodraft on Windows

Velodraft includes a small program called `velodraft-mcp.exe`. Your AI app starts it when needed. You can test the connection without sharing a drawing.

Open **Bike AI off → Connect your AI** at the bottom right. Earlier releases label the button **AI access off**. Choose your AI app. Use **Copy path**, **Copy command** or **Copy JSON** for this computer. **Copy setup link** shares this public guide with another builder. The [one-page PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.4.0/Velodraft-Connect-your-AI.pdf) is easy to print or forward.

![Velodraft showing the local setup instructions and test prompt](images/connectAI.png)

## 1. Find the program

1. [Download Velodraft for Windows](https://github.com/RedOctober357/velodraft/releases). Under **Assets**, pick the file ending in `Windows-x64.zip`.
2. Right-click the ZIP, choose **Extract All**, and keep the extracted folder somewhere permanent. Already running Velodraft? Use that same folder.
3. Find **velodraft-mcp.exe** next to **Velodraft.exe**. Right-click **velodraft-mcp.exe** and choose **Copy as path**. You don't need to double-click it or install a programming language.

## 2. Choose your AI app

Use an AI app that can run a local MCP server on this Windows PC. These settings are the same for everyone except for the path.

| Setting | What to enter |
| --- | --- |
| Name | `velodraft` |
| Type or transport | **Local / STDIO** |
| Command | Paste the full path to **velodraft-mcp.exe**. Remove surrounding quotes in a dedicated file path field. |
| Arguments, environment variables and working directory | Leave blank |

**ChatGPT desktop or Codex** · If your desktop app has **Settings → MCP servers**, choose **Add server**, fill in the table above, save and choose **Restart**. Start a new local conversation. [OpenAI setup](https://developers.openai.com/codex/mcp/)

**Claude Desktop** · Open **Settings → Developer → Edit Config**. If the file is empty, use the example below. Replace the sample path with your own, doubling each backslash in JSON. If you already have other servers, keep them and add just the `"velodraft"` entry inside `"mcpServers"`. Save the file, fully quit Claude from the system tray and reopen it. [Claude Desktop setup](https://modelcontextprotocol.io/docs/develop/connect-local-servers)

```json
{
  "mcpServers": {
    "velodraft": {
      "command": "C:\\Bikes\\Velodraft\\velodraft-mcp.exe",
      "args": []
    }
  }
}
```

**VS Code with Copilot** · Press **Ctrl+Shift+P**, run **MCP: Add Server** and choose **Command (stdio)**. Enter the executable path as the command. Keep quotes around a path with spaces when entering a full command line. Name the server `velodraft`, choose a personal configuration on this PC, and enable it in chat. [VS Code setup](https://code.visualstudio.com/docs/agent-customization/mcp-servers)

**Codex CLI** · If you prefer the terminal, open PowerShell in the folder with the two programs. Run `codex mcp list` first. If `velodraft` is absent, run these lines once and start a fresh session.

```powershell
$exe = (Get-Item -LiteralPath '.\velodraft-mcp.exe').FullName
codex mcp add velodraft -- $exe
codex mcp get velodraft
```

**Only see a URL box?** That screen expects a remote server. Velodraft uses a local program and has no server URL. Choose a desktop client with a **STDIO** option. [How remote ChatGPT apps connect](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)

## 3. Check the connection

Paste this into a new chat. Approve the read request if prompted.

> Use Velodraft's list_standards tool for the hub category. What rear hub spacing does Boost use? Leave all drawings unchanged.

Check that the AI actually used **list_standards**. You should see **148 mm**. This works even with the Velodraft window closed.

## 4. Share one bike

1. Open **Velodraft.exe** and a bike. Try an example design first.
2. Click **Bike AI off** (the robot at the bottom right) and enable **Share this design**. Older versions call this panel **Share with Codex** even when using another AI app.
3. Leave the window open and ask your AI the following.

> Use Velodraft's list_open_bikes and read_open_bike tools. Tell me my bike's name, reach, stack and stem length. Don't make any changes.

Only the windows you share appear in the list. Your AI app may send design data and notes to its provider. Workshop settings are optional. Turn sharing off when you're done.

To try a change, ask for a preview and a proposal. **Review** it in Velodraft and accept or reject it. An accepted edit can be undone. Save separately when ready.

## Review a note without sharing a bike

In RC23 or later press **Ctrl+Shift+K** and choose **My feedback**. Select a local note, choose **Share selected with AI** and confirm. Copy the prompt into your AI app. It uses `list_feedback` and `read_feedback`. Use **Stop sharing** when finished. The selection expires after 30 minutes. [What an AI can read](https://github.com/RedOctober357/velodraft/blob/main/docs/feedback.md#ask-an-ai-to-review-feedback)

## If it doesn't connect

- **No tools** — Check the path points to the extracted `velodraft-mcp.exe` on this PC. Restart the AI app and enable Velodraft's tools for the conversation.
- **No open bikes** — Check **Share this design** on the current bike. Run both apps under the same Windows account.
- **An older version shows up** — Point the server at the folder you actually use and restart your AI app after an update.

[More practice prompts](https://github.com/RedOctober357/velodraft/blob/main/docs/ai-start.md) · [Tool directory](https://github.com/RedOctober357/velodraft/blob/main/docs/mcp-tools.md) · [File access and sharing](https://github.com/RedOctober357/velodraft/blob/main/docs/mcp.md)
