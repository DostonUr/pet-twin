"""Builds site/data/pets.json, photos/ and samples/ from the PetFinder.my Adoption Prediction data on Kaggle.
Usage: python tools/get_photos.py DATA_FOLDER gallery_ids.csv     (gallery_ids.csv is an output of the notebook; needs Pillow and pandas)
Accept the competition rules on Kaggle and download the data yourself. Photos are not stored in this repository."""
import json, os, re, sys
import pandas as pd
from PIL import Image
root, ids = sys.argv[1], pd.read_csv(sys.argv[2]).PetID
out = os.path.join(os.path.dirname(__file__), "..", "site", "data"); os.makedirs(out + "/photos", exist_ok=True); os.makedirs(out + "/samples", exist_ok=True)
df = pd.read_csv(f"{root}/train/train.csv").set_index("PetID")
breeds = pd.read_csv(f"{root}/breed_labels.csv").set_index("BreedID").BreedName; colors = pd.read_csv(f"{root}/color_labels.csv").set_index("ColorID").ColorName
def photo(pet, path, size=320):
    im = Image.open(f"{root}/train_images/{pet}-1.jpg").convert("RGB"); w, h = im.size; s = size / min(w, h)
    im = im.resize((max(size, round(w*s)), max(size, round(h*s))), Image.BICUBIC); w, h = im.size; l, t = (w-size)//2, (h-size)//2
    im.crop((l, t, l+size, t+size)).save(path, "JPEG", quality=80)
pets = []
for n, pet in enumerate(ids):
    d = df.loc[pet]; name = str(d.Name).strip()
    pets.append(dict(name=name.title() if re.fullmatch("[A-Za-z]{2,12}", name) else "", type="Dog" if d.Type == 1 else "Cat", age=int(d.Age),
        sex={1: "Male", 2: "Female"}.get(d.Gender, ""), breed=str(breeds.get(d.Breed1)), colors=[colors[c] for c in (d.Color1, d.Color2, d.Color3) if c > 0]))
    photo(pet, f"{out}/photos/{n}.jpg")
json.dump(pets, open(out + "/pets.json", "w"))
print(len(pets), "animals saved. Add six sample photos as site/data/samples/0.jpg to 5.jpg.")
