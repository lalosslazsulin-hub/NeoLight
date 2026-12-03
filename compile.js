const fs = require('fs');
const Packager = require('@turbowarp/packager');

async function compileProject() {
  const sb3Buffer = fs.readFileSync('project.sb3');
  
  // Load the .sb3 file into the packager
  const loadedProject = await Packager.loadProject(sb3Buffer);
  
  const packager = new Packager.Packager();
  packager.project = loadedProject;

  // Enable TurboWarp's JavaScript compiler and high-speed options
  packager.options.compiler.enabled = true;
  packager.options.compiler.warpTimer = true;
  packager.options.framerate = 60;
  packager.options.highQualityPen = true;
  
  // Output as a standalone HTML+JS bundle (or change target to 'zip' for separate JS files)
  packager.options.target = 'html';

  const result = await packager.package();
  
  fs.mkdirSync('dist', { recursive: true });
  fs.writeFileSync('dist/compiled-project.html', result.data);
  console.log('Compilation complete: dist/compiled-project.html');
}

compileProject().catch((err) => {
  console.error('Compilation failed:', err);
  process.exit(1);
});
