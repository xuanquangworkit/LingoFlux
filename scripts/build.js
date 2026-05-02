/**
 * LingoFlux - Build Script
 * Creates a production-ready extension package
 */

const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, '..', 'src');
const distDir = path.join(__dirname, '..', 'dist');

// Files and folders to copy
const filesToCopy = [
  'manifest.json',
  'scripts',
  'pages',
  'assets',
  '_locales'
];

// Clean dist directory
function cleanDist() {
  if (fs.existsSync(distDir)) {
    fs.rmSync(distDir, { recursive: true });
  }
  fs.mkdirSync(distDir, { recursive: true });
}

// Copy files recursively
function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    const files = fs.readdirSync(src);
    for (const file of files) {
      copyRecursive(path.join(src, file), path.join(dest, file));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

// Main build function
function build() {
  console.log('🔨 Building LingoFlux...\n');
  
  // Clean
  cleanDist();
  console.log('✓ Cleaned dist directory');
  
  // Copy files
  for (const file of filesToCopy) {
    const srcPath = path.join(srcDir, file);
    const destPath = path.join(distDir, file);
    
    if (fs.existsSync(srcPath)) {
      copyRecursive(srcPath, destPath);
      console.log(`✓ Copied ${file}`);
    } else {
      console.log(`⚠ Skipped ${file} (not found)`);
    }
  }
  
  // Create ZIP if requested
  if (process.argv.includes('--zip')) {
    try {
      const archiver = require('archiver');
      const pkg = require('../package.json');
      const zipName = `lingoflux-v${pkg.version}.zip`;
      const zipPath = path.join(__dirname, '..', zipName);
      
      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });
      
      archive.pipe(output);
      archive.directory(distDir, false);
      archive.finalize();
      
      output.on('close', () => {
        console.log(`\n📦 Created ${zipName} (${archive.pointer()} bytes)`);
      });
    } catch (e) {
      console.log('\n⚠ Zip creation skipped (install archiver: npm i -D archiver)');
    }
  }
  
  console.log('\n✅ Build complete!');
  console.log(`   Output: ${distDir}`);
}

build();
