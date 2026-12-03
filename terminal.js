(function () {
  "use strict";

  var terminal = document.querySelector("[data-terminal]");
  var output = document.getElementById("terminal-output");
  var form = document.getElementById("terminal-form");
  var input = document.getElementById("terminal-input");

  if (!terminal || !output || !form || !input) return;

  var universeAvailable = !document.getElementById("worlds")?.hidden;
  var MAX_ENTRIES = 100;
  var MAX_HISTORY = 50;
  var history = [];
  var historyIndex = 0;
  var historyDraft = "";
  var lastCompletion;
  var isComposing = false;
  var lastFortuneIndex = -1;
  var chatTimer;
  var typing;
  var promptDisplay = form.querySelector(".terminal-prompt");
  var linux = window.createTerminalLinux({
    getFiles: getVirtualFiles,
    getHistory: function () { return history; },
    siteCommands: [
      "help", "about", "now", "projects", "links", "fortune", "chat", "summon",
      ...Object.keys(roommateDialogue.characters),
      ...(universeAvailable ? ["universe", "orbit", "visit"] : [])
    ],
    commandArguments: {
      chat: Object.keys(roommateDialogue.channels),
      ...(universeAvailable ? { visit: ["origin", "intelligence", "ventures", "observatory", "playground"] } : {})
    }
  });

  var fortunes = [
    "把复杂的事情讲清楚，本身就是一种创造。",
    "先构建一个能工作的版本，再让它长出自己的性格。",
    "Enough abstraction makes it concrete.",
    "好工具不会替你思考，它会让思考走得更远。",
    "保持好奇，也给偶然留一点空间。"
  ];

  var helpLines = [
    ...linux.help,
    "",
    "站点命令",
    "  help          查看命令列表",
    "  about         认识羽白",
    "  now           查看当前作品与关注方向",
    "  projects      浏览项目、获奖信息与演示",
    ...(universeAvailable ? [
      "  universe      返回宇宙总览",
      "  orbit         开启自动探索（universe 退出）",
      "  visit <planet> 进入星球（origin / intelligence / ventures / observatory / playground）"
    ] : []),
    "  links         打开 GitHub 与项目入口",
    "  fortune       获取一条随机短句",
    "  claude / gpt / deepseek  和一位室友聊天",
    "  chat / summon  随机开一场室友群聊",
    "  chat <话题>   midnight / coding / life / yubai / chaos"
  ];

  function trimOutput() {
    while (output.querySelectorAll(".terminal-entry").length > MAX_ENTRIES) {
      var oldest = output.querySelector(".terminal-entry");
      if (!oldest) break;
      oldest.remove();
    }
  }

  function scrollToLatest() {
    output.scrollTop = output.scrollHeight;
  }

  function appendLine(text, className) {
    var line = document.createElement("p");
    line.className = "terminal-line terminal-entry" + (className ? " " + className : "");
    line.textContent = text;
    appendEntry(line);
  }

  function appendEntry(line) {
    output.appendChild(line);
    trimOutput();
    scrollToLatest();
  }

  function appendLines(lines, className) {
    lines.forEach(function (line) {
      appendLine(line, className);
    });
  }

  function appendCommand(command) {
    var line = document.createElement("p");
    var prompt = document.createElement("span");
    var value = document.createElement("span");

    line.className = "terminal-line terminal-entry terminal-command";
    prompt.className = "terminal-prompt";
    prompt.textContent = linux.prompt();
    value.textContent = command;
    line.appendChild(prompt);
    line.appendChild(value);
    output.appendChild(line);
    trimOutput();
  }

  function getProjects() {
    return Array.prototype.map.call(
      document.querySelectorAll("#projects .project-card:not([hidden])"),
      function (card) {
        var title = card.querySelector("h3");
        var descriptions = Array.from(card.querySelectorAll(".project-description"), function (p) { return p.textContent.trim(); });
        var award = card.querySelector(".project-award");
        var link = card.querySelector(".project-link");
        return {
          title: title ? title.textContent.trim() : "",
          description: descriptions.join("\n"),
          award: award ? award.textContent.trim() : "",
          linkLabel: link ? link.firstChild.textContent.trim() : "",
          href: link ? link.getAttribute("href") : ""
        };
      }
    ).filter(function (project) {
      return project.title && project.href;
    });
  }

  function getVirtualFiles() {
    var files = {
      "README.md": [
        "# 羽白的个人宇宙",
        "这里是访客终端。虚拟文件来自本站的公开内容。",
        "输入 ls 查看目录，输入 help 查看命令。",
        "用 cd projects 浏览项目，或输入 chat 和室友开一场群聊。"
      ].join("\n"),
      "about.txt": document.querySelector(".about-intro").textContent.trim(),
      "links.txt": "GitHub @lemon-neko — https://github.com/lemon-neko"
    };
    getProjects().forEach(function (project, index) {
      var slug = project.title.toLowerCase().match(/[a-z0-9]+/g)?.join("-") || "project-" + (index + 1);
      files["projects/" + slug + ".txt"] = [project.title, project.description, project.award, project.href].filter(Boolean).join("\n");
      files["links.txt"] += "\n" + project.title + " — " + project.href;
    });
    return files;
  }

  function appendLink(label, href) {
    var line = document.createElement("p");
    line.className = "terminal-line terminal-entry";

    var link = document.createElement("a");
    link.className = "terminal-link";
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label + " ↗";
    link.setAttribute("aria-label", label + "（在新标签页打开）");

    line.appendChild(link);
    output.appendChild(line);
    trimOutput();
    scrollToLatest();
  }

  function appendProjects() {
    var projects = getProjects();
    if (!projects.length) {
      appendLine("项目展示正在更新。", "terminal-muted");
      return;
    }

    appendLine("项目展示：");
    projects.forEach(function (project, index) {
      appendLine((index + 1) + ". " + project.title);
      if (project.award) appendLine(project.award, "terminal-award");
      if (project.description) appendLine(project.description, "terminal-muted");
      appendLink(project.linkLabel + " — " + project.title, project.href);
    });
  }

  function appendLinks() {
    appendLink("GitHub @lemon-neko", "https://github.com/lemon-neko");
    getProjects().forEach(function (project) {
      appendLink(project.title, project.href);
    });
  }

  function appendRoommate(id, text, showMapLink) {
    var line = document.createElement("p");
    line.className = "terminal-line terminal-entry terminal-roommate";
    line.dataset.speaker = id;
    var name = document.createElement("strong");
    name.textContent = roommateDialogue.characters[id].name;
    var copy = document.createElement("span");
    copy.append(name, " · " + text);
    var avatar = document.querySelector('#roommate-sighting [data-roommate="' + id + '"] svg').cloneNode(true);
    if (showMapLink && universeAvailable) {
      var link = document.createElement("a");
      link.className = "terminal-link";
      link.href = "#home";
      link.textContent = "去星图看看 ↑";
      copy.append(" ", link);
    }
    line.append(avatar, copy);
    appendEntry(line);
    window.dispatchEvent(new CustomEvent("yubai:roommate-line", { detail: { id: id, text: text } }));
  }

  function meetRoommate(id) {
    var text = roommateDialogue.line(id, "replies");
    var name = roommateDialogue.characters[id].name;
    appendRoommate(id, text, true);
    window.dispatchEvent(new CustomEvent("yubai:roommate", { detail: { id: id, name: name, text: text } }));
  }

  function stopChat() {
    clearTimeout(chatTimer);
    typing?.remove();
  }

  function startChat(topic, summoned) {
    var scene = roommateDialogue.chat(topic);
    if (!scene) {
      appendLine("没找到这个频道。试试 chat midnight / coding / life / yubai / chaos。", "terminal-error");
      return;
    }
    if (!universeAvailable) window.dispatchEvent(new Event("yubai:roommates-chat-start"));
    var channel = roommateDialogue.channels[scene.channel] || "隐藏频道";
    appendLine((summoned ? "三位室友上线 · " : "") + channel + " / " + scene.title + "（本地剧本）", "terminal-chat-title");
    typing = document.createElement("p");
    typing.className = "terminal-line terminal-typing";
    typing.setAttribute("aria-hidden", "true");
    function next(index) {
      if (index === scene.messages.length) return;
      var [id, text] = scene.messages[index];
      var dots = document.createElement("span");
      dots.textContent = "…";
      typing.dataset.speaker = id;
      typing.replaceChildren(roommateDialogue.characters[id].name + " 正在输入", dots);
      output.append(typing);
      scrollToLatest();
      chatTimer = setTimeout(function () {
        typing.remove();
        appendRoommate(id, text, false);
        next(index + 1);
      }, Math.min(750, 300 + text.length * 10));
    }
    next(0);
  }

  function runCommand(rawCommand) {
    var command = rawCommand.trim();
    if (!command) return;

    stopChat();
    appendCommand(command);

    var firstSpace = command.search(/\s/);
    var name = (firstSpace === -1 ? command : command.slice(0, firstSpace)).toLowerCase();
    var argument = firstSpace === -1 ? "" : command.slice(firstSpace).trim();

    var result = linux.run(command, name);
    if (result) {
      if (result.error) appendLine(result.error, "terminal-error");
      else if (result.text) appendLine(result.text);
      promptDisplay.textContent = linux.prompt();
      scrollToLatest();
      return;
    }

    switch (name) {
      case "help":
        appendLines(helpLines, "terminal-muted");
        break;
      case "about":
        appendLine("羽白 — AI Engineer · Builder · Observer");
        appendLine(document.querySelector(".about-intro").textContent, "terminal-muted");
        break;
      case "now":
        appendLine("当前作品：");
        getProjects().forEach(function (project) {
          appendLine("  " + project.title + (project.award ? " — " + project.award : ""));
        });
        document.querySelectorAll(".currently-list li").forEach(function (item) {
          appendLine(item.querySelector("strong").textContent + " — " + item.querySelector("p").innerText, "terminal-muted");
        });
        appendLine("输入 projects 查看项目介绍与体验入口。", "terminal-muted");
        break;
      case "universe":
      case "orbit":
        if (universeAvailable) window.yubaiUniverse?.overview({ orbit: name === "orbit" });
        else appendLine("宇宙探索暂未开放。", "terminal-muted");
        break;
      case "visit":
        if (!universeAvailable) {
          appendLine("宇宙探索暂未开放。", "terminal-muted");
          break;
        }
        if (!window.yubaiUniverse?.visit(argument.toLowerCase() === "life" || argument === "人生" ? "ventures" : argument.toLowerCase())) {
          appendLine("未知星球。可用：origin、intelligence、ventures、observatory、playground。", "terminal-error");
        }
        break;
      case "projects":
        appendProjects();
        break;
      case "links":
        appendLinks();
        break;
      case "fortune":
        var nextIndex = Math.floor(Math.random() * fortunes.length);
        if (fortunes.length > 1 && nextIndex === lastFortuneIndex) {
          nextIndex = (nextIndex + 1) % fortunes.length;
        }
        lastFortuneIndex = nextIndex;
        appendLine(fortunes[nextIndex], "terminal-success");
        break;
      case "clear":
        output.replaceChildren();
        break;
      case "neko":
        appendLine(" /\\_/\\\n( o.o )\n > ^ <", "terminal-ascii");
        appendLine("你发现了一只藏在终端里的猫。", "terminal-muted");
        window.dispatchEvent(new CustomEvent("yubai:neko-found"));
        break;
      case "claude":
      case "gpt":
      case "deepseek":
        meetRoommate(name);
        break;
      case "summon":
      case "chat":
        startChat(name === "summon" ? "" : argument.toLowerCase(), name === "summon");
        break;
      case "sudo":
        appendLine("权限不足：这里没有 root，只有好奇心。", "terminal-error");
        break;
      default:
        appendLine("command not found: " + name + "。输入 help 查看可用命令。", "terminal-error");
    }

    scrollToLatest();
  }

  function submitCommand(value) {
    if (isComposing) return;
    var command = value.trim();
    if (!command) return;

    if (history[history.length - 1] !== command) {
      history.push(command);
      if (history.length > MAX_HISTORY) history.shift();
    }
    historyIndex = history.length;
    historyDraft = "";
    lastCompletion = null;
    input.value = "";
    runCommand(command);
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    submitCommand(input.value);
  });
  window.addEventListener("yubai:roommates-summoned", function () { runCommand("summon"); });
  function requestRoommate(id) {
    if (id && Object.hasOwn(roommateDialogue.characters, id)) runCommand(id);
  }
  window.addEventListener("yubai:roommate-request", function (event) {
    requestRoommate(event.detail?.id);
  });
  window.addEventListener("pagehide", stopChat);
  var guide = document.querySelector(".console-guide");
  if (guide) {
    var stackedConsole = matchMedia("(max-width:680px)");
    guide.querySelector(".console-commands").hidden = false;
    var group = guide.querySelector(".console-chat");
    var toggle = group.querySelector(".console-chat-toggle");
    var channels = group.querySelector(".roommate-channels");

    function setChannels(open, restoreFocus) {
      toggle.setAttribute("aria-expanded", String(open));
      channels.hidden = !open;
      if (restoreFocus) toggle.focus({ preventScroll: true });
    }

    toggle.addEventListener("click", function () {
      setChannels(channels.hidden);
    });
    group.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || channels.hidden) return;
      event.preventDefault();
      setChannels(false, true);
    });
    function closeOutside(event) {
      if (!channels.hidden && !group.contains(event.target)) setChannels(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    guide.querySelectorAll(".roommate-card").forEach(function (button) { button.disabled = false; });
    guide.addEventListener("click", function (event) {
      var button = event.target.closest("[data-command]");
      if (!button) return;
      var topicSelected = channels.contains(button);
      if (group.contains(button)) setChannels(false, topicSelected);
      submitCommand(button.dataset.command);
      if (stackedConsole.matches && button.closest(".roommates, .console-chat")) {
        terminal.querySelector(".terminal-screen").scrollIntoView({block:"nearest"});
      }
    });
  }

  input.addEventListener("compositionstart", function () {
    isComposing = true;
  });

  input.addEventListener("compositionend", function () {
    isComposing = false;
  });

  function updateInput(value, caret = value.length) {
    input.value = value;
    input.setSelectionRange(caret, caret);
  }

  function completeInput() {
    if (input.selectionStart !== input.selectionEnd) return false;
    var result = linux.complete(input.value, input.selectionStart);
    if (!result || result.value.length > input.maxLength) {
      lastCompletion = null;
      return false;
    }
    if (result.value !== input.value || result.caret !== input.selectionStart) {
      updateInput(result.value, result.caret);
      lastCompletion = result.candidates.length > 1 ? result : null;
      return true;
    }
    if (!lastCompletion || lastCompletion.value !== result.value || lastCompletion.caret !== result.caret) {
      lastCompletion = result;
      return true;
    }
    if (!lastCompletion.listed && result.candidates.length > 1) {
      appendLine(result.candidates.join("  "), "terminal-muted");
      lastCompletion.listed = true;
      return true;
    }
    // Once candidates are shown, let another Tab move to the next control.
    lastCompletion = null;
    return false;
  }

  function cancelInput() {
    if (!input.value && !typing?.isConnected) return false;
    stopChat();
    appendCommand(input.value + "^C");
    updateInput("");
    historyIndex = history.length;
    historyDraft = "";
    scrollToLatest();
    return true;
  }

  input.addEventListener("input", function () { lastCompletion = null; });
  input.addEventListener("blur", function () { lastCompletion = null; });
  input.addEventListener("keydown", function (event) {
    if (isComposing || event.isComposing) return;
    if (event.key === "Tab" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (completeInput()) event.preventDefault();
      return;
    }
    lastCompletion = null;
    var key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && !event.altKey && key === "l") {
      event.preventDefault();
      stopChat();
      output.replaceChildren();
      return;
    }

    if (key === "escape" && cancelInput()) {
      event.preventDefault();
      return;
    }

    if (event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      var start = input.selectionStart;
      var end = input.selectionEnd;
      // Some desktop engines report the ASCII control character in event.key.
      var controlKey = /^Key[A-Z]$/.test(event.code) ? event.code.slice(3).toLowerCase() : key;
      switch (controlKey) {
        case "a":
        case "e": {
          event.preventDefault();
          var edge = controlKey === "a" ? 0 : input.value.length;
          input.setSelectionRange(edge, edge);
          return;
        }
        case "u":
        case "k":
          event.preventDefault();
          input.setRangeText("", controlKey === "u" ? 0 : start, controlKey === "u" ? end : input.value.length, "start");
          return;
        case "c":
          if (start === end && cancelInput()) event.preventDefault();
          return;
      }
    }

    if (event.key === "Enter") {
      event.preventDefault();
      form.requestSubmit();
      return;
    }

    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || !history.length) return;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (historyIndex === history.length) historyDraft = input.value;
      historyIndex = Math.max(0, historyIndex - 1);
      updateInput(history[historyIndex]);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyIndex === history.length) return;
      historyIndex++;
      updateInput(historyIndex === history.length ? historyDraft : history[historyIndex]);
    }
  });

  terminal.addEventListener("click", function (event) {
    var avatar = event.target.closest("[data-roommate-avatar]");
    if (avatar) {
      requestRoommate(avatar.dataset.roommateAvatar);
      return;
    }
    if (event.target.closest("a, button, .console-guide") || event.target === input) return;
    input.focus();
  });

  terminal.querySelectorAll("[data-roommate-avatar]").forEach(function (avatar) {
    var name = roommateDialogue.characters[avatar.dataset.roommateAvatar].name;
    avatar.title = name + " · 在线";
    avatar.setAttribute("aria-label", "和 " + name + " 聊天（在线）");
    avatar.disabled = false;
  });
  terminal.dataset.ready = "true";
})();
