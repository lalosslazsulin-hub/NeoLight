<!-- Include JSZip via CDN for reading .sb3 archives -->
<script src="https://cloudflare.com"></script>

<script type="module">
  import NeoLightVM from './neolight-vm.js';
  import NeoLightRenderer from './neolight-renderer.js';

  const stageCanvas = document.getElementById('neolight-stage');
  const renderer = new NeoLightRenderer(stageCanvas);
  const vm = new NeoLightVM(renderer);

  // Expose globally for your Addons & Customizer menus
  window.NeoLight = { vm, renderer };

  // Handle .sb3 file loading
  document.getElementById('sb3-upload')?.addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const zip = await JSZip.loadAsync(file);
    const projectJsonText = await zip.file('project.json').async('string');
    const projectJson = JSON.parse(projectJsonText);

    // Load all costume images into renderer cache
    for (const target of projectJson.targets) {
      for (const costume of target.costumes || []) {
        const assetFile = zip.file(costume.md5ext);
        if (assetFile) {
          const blob = await assetFile.async('blob');
          const img = new Image();
          img.src = URL.createObjectURL(blob);
          await img.decode();
          renderer.registerAsset(costume.assetId, img);
        }
      }
    }

    vm.loadProject(projectJson);
    vm.start();
  });
</script>
