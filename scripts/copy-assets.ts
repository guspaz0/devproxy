import fs from 'fs';
import path from 'path';

const sourceDir = './src/assets';
const destDir = './build/src/assets';

// Check if source directory exists
if (!fs.existsSync(sourceDir)) {
  console.error(`Source directory does not exist: ${sourceDir}`);
  process.exit(1);
}

// Create destination directory if it doesn't exist
if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
  console.log(`Created directory: ${destDir}`);
}

// Copy all files from source to destination
const copyDirectory = (source: string, destination: string) => {
  const files = fs.readdirSync(source);
  
  files.forEach(file => {
    const sourcePath = path.join(source, file);
    const destPath = path.join(destination, file);
    
    const stat = fs.statSync(sourcePath);
    
    if (stat.isDirectory()) {
      // Create subdirectory if it doesn't exist
      if (!fs.existsSync(destPath)) {
        fs.mkdirSync(destPath, { recursive: true });
      }
      // Recursively copy subdirectory
      copyDirectory(sourcePath, destPath);
    } else {
      // Copy file
      fs.copyFileSync(sourcePath, destPath);
      console.log(`Copied: ${file}`);
    }
  });
};

// Ensure the assets directory exists in dist
if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

// Copy all assets
copyDirectory(sourceDir, destDir);

// Copy app directory contents (HTML files, etc.)
const appSourceDir = './src/app';
const appDestDir = './build/src/app';

if (fs.existsSync(appSourceDir)) {
  copyDirectory(appSourceDir, appDestDir);
  console.log('App directory copied successfully');
} else {
  console.warn('App directory not found:', appSourceDir);
}

console.log('Asset copy process completed.');