#!/bin/bash

zip -r ../pasteit . -x ".git/*" -x "*/.git/*" -x ".gitignore" -x "pasteit.pem" -x "build.sh"
