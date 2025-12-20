# AWS Lambda用 Dockerfile (Container Image)
# 顔特徴量分析Lambda関数

FROM public.ecr.aws/lambda/python:3.11

# 作業ディレクトリ
WORKDIR ${LAMBDA_TASK_ROOT}

# システム依存関係をインストール
RUN yum install -y \
    libGL \
    libglib2.0-0 \
    libgomp \
    gcc-c++ \
    make \
    && yum clean all

# Python依存関係をコピー
COPY requirements.txt .

# Python依存関係をインストール
RUN pip3 install --no-cache-dir -r requirements.txt

# Lambda関数コードをコピー
COPY lambda_function.py .
COPY face_analyzer.py .

# Lambda ハンドラーを設定
CMD ["lambda_function.lambda_handler"]

