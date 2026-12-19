#!/bin/bash
# Lance une scène avec rendu Vulkan logiciel (lavapipe) sous Xvfb
export VK_ICD_FILENAMES=/opt/lavapipe/lvp_icd.json
cd "$(dirname "$0")/.."
timeout ${TIMEOUT:-300} xvfb-run -a -s "-screen 0 ${RES:-1280x720}x24" godot --path . --rendering-driver vulkan "$@" 2>&1 | grep -v "ALSA\|audio\|dummy driver\|at: init\|at: initialize" 
