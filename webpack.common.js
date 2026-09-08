const path = require('path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');
const packageJson = require('./package.json');

module.exports = {
    entry: './src/Game.ts',
    plugins: [
        new webpack.DefinePlugin({ APP_VERSION: JSON.stringify(packageJson.version) }),
        new HtmlWebpackPlugin({title: 'Tetris (Arcade)'}),
        new CopyPlugin({patterns: [{ from: "static", to: "api/tstetris" }]}),
    ],
    output: {
        filename: '[name].[contenthash].js',
        path: path.resolve(__dirname, 'dist'),
        clean: true
    },
    module: {
        rules: [
            {
                test: /\.ts$/,
                loader: 'esbuild-loader',
                options: {
                    loader: 'ts',
                    target: 'es6'
                },
                exclude: /node_modules/
            },
            {
                test: /\.css$/i,
                use: ["style-loader", "css-loader"]
            },
            {
                test: /\.png$/i,
                type: 'asset/resource'
            }
        ]
    },
    resolve: {
        extensions: ['.ts', '.js']
    }
};
