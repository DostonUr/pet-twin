# Pet Twin

Add a photo of your cat or dog, meet a rescue animal that looks like it, and give in your pet's name.

Live demo: https://pet-twin.pages.dev

Made for the Kaggle hackathon *PetFinder.my – AI Fur Good*. **This is a demo: the payment step is simulated and no money moves.** The animals are past listings and may no longer need a home.

## How it works

The page is only static files. A compressed DINOv2 image model runs in the visitor's browser, so photos are never uploaded and there is no matching server. `notebook.ipynb` builds and tests the matching.

| Path | What it is |
|---|---|
| `site/` | The web page |
| `site/matcher.js` | The matching, in a browser worker |
| `site/data/head.json`, `vectors.bin` | Learned numbers from the notebook |
| `site/_headers` | Security and caching rules for Cloudflare Pages |
| `tools/` | Scripts to fetch the model, build the photo gallery and run the page locally |

## Run it

Photos and the model are not in this repository.

1. `python tools/get_model.py`
2. Join the [PetFinder.my Adoption Prediction](https://www.kaggle.com/competitions/petfinder-adoption-prediction) competition on Kaggle and download its data.
3. Run `notebook.ipynb` on Kaggle and download `gallery_ids.csv`.
4. `python tools/get_photos.py DATA_FOLDER gallery_ids.csv`
5. `python tools/serve.py site 8123`, then open http://127.0.0.1:8123

## Credits

- Pet photos and details: PetFinder.my, from its public Kaggle datasets. They are not covered by this repository's license.
- Image model: DINOv2 small by Meta, Apache 2.0, ONNX version by Xenova.
- Browser runtime: ONNX Runtime Web by Microsoft, MIT.
- Built with help from Claude.
