/* A small shell over the visitor console's public, in-memory files. */
"use strict";

window.createTerminalLinux = function ({ getFiles, getHistory, siteCommands = [], commandArguments = {} }) {

  const home = "/home/visitor";
  let cwd = home;
  let previous = home;

  const help = [
    "Linux 基础命令（站点虚拟目录）",
    "  pwd · ls [-alh] [路径] · cd [目录] · tree [目录]",
    "  cat <文件> · head / tail [-n 行数] <文件>",
    "  grep [-in] <文本> <文件> · wc [-lwc] <文件>",
    "  whoami · hostname · uname [-a] · date · history",
    "  echo <文本> · clear · man <命令>",
    "  Tab 补全，连按两次查看候选，↑ / ↓ 浏览历史",
    "  Ctrl+A / E 跳到行首 / 行尾，Ctrl+U / K 删到行首 / 行尾，Esc / Ctrl+C 取消",
    "  例如 ls -la、cd projects、cat ~/README.md | head -n 3"
  ];
  const manual = {
    pwd: "pwd                     显示当前目录的绝对路径",
    ls: "ls [-alh] [路径]        列出内容。-a 显示隐藏项，-l 查看详情，-h 显示易读文件大小",
    cd: "cd [目录]               切换目录。支持 ~、.、..、- 和绝对路径",
    tree: "tree [目录]             以树形列出目录",
    cat: "cat <文件>…             显示文件内容",
    head: "head [-n 行数] <文件>   查看开头几行，默认 10 行",
    tail: "tail [-n 行数] <文件>   查看末尾几行，默认 10 行",
    grep: "grep [-in] <文本> [文件]   按文本匹配行。-i 忽略大小写，-n 显示行号",
    wc: "wc [-lwc] [文件]        统计行数、词数和 UTF-8 字节数",
    whoami: "whoami                  显示访客用户名",
    hostname: "hostname                显示虚拟主机名",
    uname: "uname [-a]              查看虚拟系统信息",
    date: "date                    显示本地时间",
    history: "history                 查看本次访问的命令记录",
    echo: "echo <文本>             输出文字",
    clear: "clear                   清空终端输出",
    man: "man <命令>              查看命令说明"
  };
  const encode = new TextEncoder();
  const byteCount = text => encode.encode(text).length;
  const withNewline = text => text ? text.replace(/\n?$/, "\n") : "";
  const lines = text => text ? text.replace(/\n$/, "").split("\n") : [];
  const basename = path => path.split("/").at(-1) || "/";
  const commands = new Set(Object.keys(manual).filter(name => name !== "clear"));
  // Pipeline stages only pass strings, using the same virtual files as standalone commands.
  const pipeCommands = new Set([...commands].filter(name => name !== "cd" && name !== "man"));

  function scan(command) {
    const tokens = [];
    let quote = "", value = "", start = -1, danglingEscape = false;
    const pushWord = end => {
      if (start !== -1) tokens.push({ kind: "word", start, end, value });
      value = "";
      start = -1;
    };
    for (let i = 0; i < command.length; i++) {
      const char = command[i];
      if (!quote && char === "|") {
        pushWord(i);
        tokens.push({ kind: "pipe", start: i, end: i + 1 });
      } else if (!quote && /\s/.test(char)) {
        pushWord(i);
      } else {
        if (start === -1) start = i;
        if (char === "\\" && quote !== "'") {
          if (i + 1 === command.length) danglingEscape = true;
          else value += command[++i];
        } else if (quote) {
          if (char === quote) quote = "";
          else value += char;
        } else if (char === '"' || char === "'") {
          quote = char;
        } else {
          value += char;
        }
      }
    }
    pushWord(command.length);
    return { tokens, quote, danglingEscape };
  }

  function parse(command) {
    const { tokens, quote, danglingEscape } = scan(command);
    if (danglingEscape) throw new Error("缺少转义字符");
    if (quote) throw new Error("引号未闭合");
    const stages = [[]];
    for (const token of tokens) {
      if (token.kind === "pipe") stages.push([]);
      else stages.at(-1).push(token.value);
    }
    if (stages.some(stage => !stage.length)) throw new Error("管道两侧需要命令");
    return stages;
  }

  function resolve(target) {
    let expanded = target === "~" || target.startsWith("~/") ? home + target.slice(1) : target;
    if (!expanded.startsWith("/")) expanded = cwd + "/" + expanded;
    const parts = [];
    for (const part of expanded.split("/")) {
      if (part === "..") parts.pop();
      else if (part && part !== ".") parts.push(part);
    }
    return "/" + parts.join("/");
  }

  function makeFiles() {
    const files = new Map();
    function add(path, text) {
      if (files.has(path)) return;
      if (path !== "/") add(path.slice(0, path.lastIndexOf("/")) || "/", null);
      files.set(path, text === null ? null : withNewline(text));
    }
    for (const [name, text] of Object.entries(getFiles())) add(home + "/" + name, text);
    add(home + "/.profile", "USER=visitor\nHOME=/home/visitor\nSHELL=space-console");
    add("/etc/hostname", "yubai");
    add("/etc/os-release", 'NAME="Yubai Space Console"\nID=yubai-console');
    return files;
  }

  function flags(args, allowed, name) {
    const options = new Set();
    const operands = [];
    let reading = true;
    for (const arg of args) {
      if (reading && arg === "--") reading = false;
      else if (reading && /^-.+/.test(arg)) {
        for (const option of arg.slice(1)) {
          if (!allowed.includes(option)) throw new Error(name + ": 不支持选项 -" + option);
          options.add(option);
        }
      } else operands.push(arg);
    }
    return { options, operands };
  }

  function getEntry(files, target, name) {
    const path = resolve(target);
    if (!files.has(path)) throw new Error(name + ": " + target + ": 没有那个文件或目录");
    if (target.endsWith("/") && files.get(path) !== null) {
      throw new Error(name + ": " + target + ": 不是目录");
    }
    return path;
  }

  function readFile(files, target, name) {
    const text = files.get(getEntry(files, target, name));
    if (text === null) throw new Error(name + ": " + target + ": 是目录");
    return text;
  }

  function readInput(files, operands, stdin, name) {
    if (operands.length) return operands.map(target => readFile(files, target, name)).join("");
    if (stdin !== null) return stdin;
    throw new Error("用法：" + manual[name].trim());
  }

  function listDirectory(files, path, all) {
    const prefix = path === "/" ? "/" : path + "/";
    return [...files.keys()].filter(entry => {
      const name = entry.slice(prefix.length);
      return entry.startsWith(prefix) && name && !name.includes("/") && (all || !name.startsWith("."));
    }).sort();
  }

  function list(files, args) {
    const { options, operands } = flags(args, "alh", "ls");
    return (operands.length ? operands : ["."]).map(target => {
      const path = getEntry(files, target, "ls");
      const directory = files.get(path) === null;
      const entries = directory ? listDirectory(files, path, options.has("a")) : [path];
      const heading = operands.length > 1 ? target + ":\n" : "";
      const names = entries.map(entry => basename(entry) + (files.get(entry) === null && entry !== "/" ? "/" : ""));
      const showDots = directory && options.has("a");
      if (!options.has("l")) return withNewline(heading + (showDots ? [".", "..", ...names] : names).join("\n"));
      const detail = entries.map((entry, i) => {
        const text = files.get(entry);
        const size = text === null ? 0 : byteCount(text);
        const label = options.has("h") && size >= 1024 ? (size / 1024).toFixed(1) + "K" : String(size);
        return (text === null ? "dr-xr-xr-x" : "-r--r--r--") + "  visitor  " + label.padStart(5) + "  " + names[i];
      });
      if (showDots) detail.unshift("dr-xr-xr-x  visitor      0  .", "dr-xr-xr-x  visitor      0  ..");
      return withNewline(heading + detail.join("\n"));
    }).join(operands.length > 1 ? "\n" : "");
  }

  function tree(files, target) {
    const root = getEntry(files, target, "tree");
    const result = [target];
    function visit(path, prefix) {
      const children = listDirectory(files, path, false);
      children.forEach((child, index) => {
        const last = index === children.length - 1;
        const directory = files.get(child) === null;
        result.push(prefix + (last ? "└── " : "├── ") + basename(child) + (directory ? "/" : ""));
        if (directory) visit(child, prefix + (last ? "    " : "│   "));
      });
    }
    if (files.get(root) === null) visit(root, "");
    return withNewline(result.join("\n"));
  }

  function sliceLines(files, args, stdin, name) {
    let count = 10;
    if (args[0] === "-n" || /^-\d+$/.test(args[0] || "")) {
      const value = args[0] === "-n" ? args.splice(0, 2)[1] : args.shift().slice(1);
      if (!/^\d+$/.test(value || "")) throw new Error(name + ": 行数必须是非负整数");
      count = Number(value);
    }
    if (args[0] === "--") args.shift();
    const text = lines(readInput(files, args, stdin, name));
    return withNewline((name === "head" ? text.slice(0, count) : text.slice(Math.max(0, text.length - count))).join("\n"));
  }

  function executeStage(stage, files, stdin) {
    const [name, ...args] = stage;
    if (args[0] === "--help") return withNewline(manual[name]);
    if (["pwd", "whoami", "hostname", "date", "history"].includes(name) && args.length) {
      throw new Error("用法：" + manual[name]);
    }
    switch (name) {
      case "pwd": return withNewline(cwd);
      case "whoami": return "visitor\n";
      case "hostname": return "yubai\n";
      case "uname":
        if (!args.length) return "YubaiOS\n";
        if (args.length === 1 && args[0] === "-a") return "YubaiOS yubai Web Shell (simulated)\n";
        throw new Error("用法：uname [-a]");
      case "date": return withNewline(new Date().toString());
      case "history": return withNewline(getHistory().map((item, i) => String(i + 1).padStart(3) + "  " + item).join("\n"));
      case "echo": return args.join(" ") + "\n";
      case "man": return withNewline(manual[args[0]] && Object.hasOwn(manual, args[0]) ? manual[args[0]] : "输入 help 查看支持的命令");
      case "cd": {
        if (args.length > 1) throw new Error("cd: 参数太多");
        const target = args[0] === "-" ? previous : args[0] || home;
        const path = getEntry(files, target, "cd");
        if (files.get(path) !== null) throw new Error("cd: " + target + ": 不是目录");
        previous = cwd;
        cwd = path;
        return args[0] === "-" ? withNewline(cwd) : "";
      }
      case "ls": return list(files, args);
      case "tree":
        if (args.length > 1) throw new Error("用法：tree [目录]");
        return tree(files, args[0] || ".");
      case "cat":
        if (args[0] === "--") args.shift();
        return readInput(files, args, stdin, name);
      case "head":
      case "tail": return sliceLines(files, args, stdin, name);
      case "grep": {
        const { options, operands } = flags(args, "inF", name);
        const pattern = operands.shift();
        if (pattern === undefined) throw new Error("用法：" + manual.grep);
        const fold = value => options.has("i") ? value.toLowerCase() : value;
        const needle = fold(pattern);
        return withNewline(lines(readInput(files, operands, stdin, name))
          .flatMap((line, i) => fold(line).includes(needle) ? [(options.has("n") ? (i + 1) + ":" : "") + line] : [])
          .join("\n"));
      }
      case "wc": {
        const { options, operands } = flags(args, "lwc", name);
        const count = text => {
          const sizes = { l: text.split("\n").length - 1, w: (text.match(/\S+/g) || []).length, c: byteCount(text) };
          return ["l", "w", "c"].filter(flag => !options.size || options.has(flag)).map(flag => sizes[flag]).join("  ");
        };
        if (operands.length) return withNewline(operands.map(file => count(readFile(files, file, name)) + "  " + file).join("\n"));
        return withNewline(count(readInput(files, operands, stdin, name)));
      }
    }
  }

  function run(command, name) {
    if (!commands.has(name) && !pipeCommands.has(command.split("|", 1)[0].trim().toLowerCase())) return null;
    try {
      const stages = parse(command);
      if (stages.length > 1 && stages.some(([stage]) => !pipeCommands.has(stage.toLowerCase()))) {
        throw new Error("管道仅支持 help 中列出的 Linux 输出命令");
      }
      const files = makeFiles();
      let text = null;
      for (const [stage, ...args] of stages) text = executeStage([stage.toLowerCase(), ...args], files, text);
      return { text: text.replace(/\n$/, "") };
    } catch (error) {
      return { error: error.message };
    }
  }

  const completionCommands = [...new Set([...Object.keys(manual), ...siteCommands])].sort();
  const pathCommands = new Set(["ls", "cd", "tree", "cat", "head", "tail", "grep", "wc"]);
  const optionHints = {
    ls: ["-a", "-l", "-la", "-lh"],
    grep: ["-i", "-n", "-in", "-F"],
    head: ["-n"], tail: ["-n"], wc: ["-l", "-w", "-c"], uname: ["-a"]
  };

  function pathCandidates(prefix, command) {
    if (prefix === "~") return ["~/"];
    if (prefix === "..") return ["../"];
    const slash = prefix.lastIndexOf("/") + 1;
    const parent = prefix.slice(0, slash);
    const leaf = prefix.slice(slash);
    const files = makeFiles();
    const paths = listDirectory(files, resolve(parent || "."), leaf.startsWith("."))
      .filter(path => command !== "cd" || files.get(path) === null)
      .map(path => parent + basename(path) + (files.get(path) === null ? "/" : ""));
    return prefix === "." ? ["./", "../", ...paths] : paths;
  }

  function complete(source, caret = source.length) {
    if (!source.trim()) return null;
    const { tokens } = scan(source.slice(0, caret));
    const last = tokens.at(-1);
    const current = last?.kind === "word" && last.end === caret ? tokens.pop() : null;
    const start = current?.start ?? caret;
    const prefix = current?.value ?? "";
    const pipe = tokens.findLastIndex(token => token.kind === "pipe");
    const [command, ...args] = tokens.slice(pipe + 1).map(token => token.value.toLowerCase());
    const positional = args.filter(arg => !arg.startsWith("-") || arg === "-");
    const optionsEnded = args.includes("--");
    let choices;
    if (!command) {
      choices = pipe < 0 ? completionCommands : [...pipeCommands];
    } else if (!optionsEnded && prefix.startsWith("-") && Object.hasOwn(optionHints, command)) {
      choices = optionHints[command];
    } else if (command === "man" && !args.length) {
      choices = Object.keys(manual);
    } else if (Object.hasOwn(commandArguments, command) && !args.length) {
      choices = commandArguments[command];
    } else if (pathCommands.has(command) &&
      (command !== "grep" || positional.length > 0) &&
      (!["head", "tail"].includes(command) || args.at(-1) !== "-n")) {
      choices = pathCandidates(prefix, command);
    } else {
      return null;
    }

    const candidates = choices.filter(choice => choice.startsWith(prefix)).sort();
    if (!candidates.length) return null;
    const first = candidates[0];
    const final = candidates.at(-1);
    let shared = 0;
    while (shared < first.length && first[shared] === final[shared]) shared++;
    const suggestion = first.slice(0, shared);
    if (candidates.length > 1 && suggestion === prefix) return { value: source, caret, candidates };

    // Replace only the word under the cursor. Keep following arguments and
    // pipeline stages intact, and escape word boundaries when inserting paths.
    const end = scan(source).tokens.find(token => token.kind === "word" && token.start === start)?.end ?? caret;
    const suffix = source.slice(end);
    const escaped = suggestion.replace(/[\s\\'"|]/g, "\\$&");
    const finish = candidates.length === 1 && !suggestion.endsWith("/");
    const separator = finish && !/^\s/.test(suffix) ? " " : "";
    const value = source.slice(0, start) + escaped + separator + suffix;
    const nextCaret = start + escaped.length + (finish ? 1 : 0);
    return { value, caret: nextCaret, candidates };
  }

  function prompt() {
    const path = cwd === home || cwd.startsWith(home + "/") ? "~" + cwd.slice(home.length) : cwd;
    return "visitor@yubai:" + path + "$";
  }

  return { help, run, prompt, complete };
};
