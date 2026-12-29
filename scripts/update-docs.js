import fs from 'fs';
import { execSync } from 'child_process';

const DOC_PATH = './DOKUMENTASI.md';

function getGitInfo() {
  try {
    const lastCommitDate = execSync('git log -1 --format=%cd --date=format:"%d %b %Y, %H:%M:%S WIB" 2>/dev/null').toString().trim();
    const commitHash = execSync('git log -1 --format=%h 2>/dev/null').toString().trim();
    const branch = execSync('git rev-parse --abbrev-ref HEAD 2>/dev/null').toString().trim();
    return { lastCommitDate, commitHash, branch };
  } catch {
    return {
      lastCommitDate: new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB',
      commitHash: 'latest',
      branch: 'main'
    };
  }
}

function updateDocumentation() {
  if (!fs.existsSync(DOC_PATH)) {
    console.log('DOKUMENTASI.md belum ada, script akan dilewati.');
    return;
  }

  const git = getGitInfo();
  const nowWib = new Date().toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }) + ' WIB';

  let content = fs.readFileSync(DOC_PATH, 'utf-8');

  // Replace auto-update header block
  const pattern = /<!-- AUTO_UPDATE_START -->([\s\S]*?)<!-- AUTO_UPDATE_END -->/;
  const replacement = `<!-- AUTO_UPDATE_START -->
> 🕒 **Terakhir Diperbarui Otomatis:** \`${nowWib}\`  
> 🏷️ **Status Versi:** \`Produksi (Netlify Static Ready)\`  
> 🌿 **Cabang Git:** \`${git.branch || 'main'}\` (\`${git.commitHash || 'latest'}\`)
<!-- AUTO_UPDATE_END -->`;

  if (pattern.test(content)) {
    content = content.replace(pattern, replacement);
    fs.writeFileSync(DOC_PATH, content, 'utf-8');
    console.log(`[DOCS] DOKUMENTASI.md berhasil diperbarui otomatis pada ${nowWib}`);
  }
}

updateDocumentation();
