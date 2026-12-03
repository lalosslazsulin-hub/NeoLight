import os
import sys
import zipfile
import requests

def download_scratch_project(project_id, output_filename="compiledproject.sb3"):
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ScratchCompiler/1.0"
    }

    # 1. Fetch project metadata to get the required project_token
    meta_url = f"https://api.scratch.mit.edu/projects/{project_id}"
    meta_res = requests.get(meta_url, headers=headers)
    if meta_res.status_code != 200:
        raise Exception(f"Failed to fetch project metadata: {meta_res.status_code}")
    
    token = meta_res.json().get("project_token")
    if not token:
        raise Exception("Project token missing. The project may be unshared or deleted.")

    # 2. Download project.json using the token
    json_url = f"https://projects.scratch.mit.edu/{project_id}?token={token}"
    json_res = requests.get(json_url, headers=headers)
    if json_res.status_code != 200:
        raise Exception(f"Failed to download project.json: {json_res.status_code}")

    project_data = json_res.json()

    # 3. Collect all unique asset filenames (md5ext)
    assets = set()
    for target in project_data.get("targets", []):
        for costume in target.get("costumes", []):
            if "md5ext" in costume:
                assets.add(costume["md5ext"])
        for sound in target.get("sounds", []):
            if "md5ext" in sound:
                assets.add(sound["md5ext"])

    # 4. Bundle project.json and all assets into a .sb3 zip archive
    with zipfile.ZipFile(output_filename, "w", zipfile.ZIP_DEFLATED) as sb3:
        sb3.writestr("project.json", json_res.content)
        
        for asset in assets:
            asset_url = f"https://mit.edu{asset}/get/"
            asset_res = requests.get(asset_url, headers=headers)
            if asset_res.status_code == 200:
                sb3.writestr(asset, asset_res.content)
            else:
                print(f"Warning: Could not download asset {asset}")

    print(f"Successfully packaged {output_filename} with {len(assets)} assets.")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python fetch_project.py <PROJECT_ID>")
        sys.exit(1)
    download_scratch_project(sys.argv[1])
              
