## Model Versions and Training Differences

This project uses two main model versions, both trained on a dataset of **15,000 images** across **10 classes** (as defined in `label.json`).

### 1. `roadxpert_x1_web_model`
- **Training:** 5 epochs
- **Fine-tuning:** 5 epochs
- **Summary:** This version was trained for a shorter period, which may result in faster training but potentially lower accuracy or generalization.

### 2. `roadxpert_x1_1_web_model`
- **Training:** 20 epochs
- **Fine-tuning:** 20 epochs
- **Summary:** This version was trained and fine-tuned for a longer period, which can improve model performance but takes more time and computational resources.

### 2. `roadxpert_x1_2_web_model`
- **Training:** 30 epochs
- **Fine-tuning:** 30 epochs
- **Summary:** This version was trained and fine-tuned for a longer period, which can improve model performance but takes more time and computational resources.

### 2. `roadxpert_x1_3_web_model`
- **Training:** 40 epochs
- **Fine-tuning:** 40 epochs
- **Summary:** This version was trained and fine-tuned for a longer period, which can improve model performance but takes more time and computational resources.
