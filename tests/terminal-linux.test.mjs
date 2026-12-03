import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../terminal-linux.js", import.meta.url), "utf8");

function makeShell() {
  const context = { window: {}, TextEncoder };
  vm.runInNewContext(source, context);
  return context.window.createTerminalLinux({
    getFiles: () => ({
      "README.md": "羽白\nCareLink project\nPodcast Workspace",
      "projects/carelink.txt": "CareLink 安序智护",
      "projects/Podcast Workspace.txt": "Podcast Workspace"
    }),
    getHistory: () => ["pwd", "ls -la", "history"],
    siteCommands: ["chat", "help", "projects"],
    commandArguments: { chat: ["midnight", "coding", "life", "yubai", "chaos"] }
  });
}

function run(shell, command) {
  return shell.run(command, command.split(/\s/, 1)[0]);
}

test("virtual navigation keeps the prompt and current directory in sync", () => {
  const shell = makeShell();
  assert.equal(run(shell, "pwd").text, "/home/visitor");
  assert.doesNotMatch(run(shell, "ls").text, /\.profile/);
  assert.match(run(shell, "ls -la").text, /-r--r--r--.*\.profile/);
  assert.equal(run(shell, "cd projects").text, "");
  assert.equal(shell.prompt(), "visitor@yubai:~/projects$");
  assert.equal(run(shell, 'cat "Podcast Workspace.txt"').text, "Podcast Workspace");
  assert.match(run(shell, "cd carelink.txt").error, /不是目录/);
  assert.equal(run(shell, "pwd").text, "/home/visitor/projects");
  assert.equal(run(shell, "cd -").text, "/home/visitor");
  assert.equal(run(shell, "cat /etc/hostname").text, "yubai");
});

test("quoted arguments and pipes use only virtual text", () => {
  const shell = makeShell();
  assert.equal(run(shell, 'echo "a | b"').text, "a | b");
  assert.equal(run(shell, "cat README.md | grep -in carelink").text, "2:CareLink project");
  assert.equal(run(shell, "cat README.md | head -n 2 | tail -1").text, "CareLink project");
  assert.equal(run(shell, "cat README.md | wc -l").text, "3");
  assert.match(run(shell, "ls | cd /").error, /管道/);
  assert.match(run(shell, "cat /private/etc/passwd").error, /没有那个文件/);
  assert.match(run(shell, "history").text, /2  ls -la/);
  assert.equal(run(shell, "chat coding"), null);
});

test("completion covers commands, current-directory paths and later pipeline stages", () => {
  const shell = makeShell();
  assert.equal(shell.complete("pw").value, "pwd ");
  assert.equal(shell.complete("cd pro").value, "cd projects/");
  assert.equal(shell.complete("ls -l").candidates.join(","), "-l,-la,-lh");
  assert.equal(shell.complete("chat co").value, "chat coding ");
  assert.equal(shell.complete("cat ~/RE").value, "cat ~/README.md ");
  assert.equal(shell.complete("cat /etc/ho").value, "cat /etc/hostname ");
  assert.equal(shell.complete("cat README.md | gr").value, "cat README.md | grep ");
  assert.equal(shell.complete("cat README.md | ch"), null);
  assert.equal(shell.complete("neko"), null);
  assert.equal(shell.complete(""), null);

  const line = "cat RE | wc -l";
  const completion = shell.complete(line, "cat RE".length);
  assert.equal(completion.value, "cat README.md | wc -l");
  assert.equal(completion.caret, "cat README.md ".length);

  run(shell, "cd projects");
  const quoted = shell.complete('cat "Pod');
  assert.equal(quoted.value, "cat Podcast\\ Workspace.txt ");
  assert.equal(run(shell, quoted.value.trim()).text, "Podcast Workspace");
  assert.equal(shell.complete("cd care"), null);
});
