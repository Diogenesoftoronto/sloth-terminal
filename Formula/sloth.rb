class Sloth < Formula
  desc "Animated terminal workbench for Unsloth and Studio"
  homepage "https://github.com/Diogenesoftoronto/sloth-terminal"
  version "0.2.1"
  license "MIT"

  on_macos do
    if Hardware::CPU.arm?
      url "https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.1/sloth-terminal-darwin-arm64.tar.gz"
      sha256 "49c8eeeaf815e721e6626bf1c1f9de3339c7f0db380b3c526b27c54e7d1afdd0"
    else
      url "https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.1/sloth-terminal-darwin-x64.tar.gz"
      sha256 "e7969d195270c67b3bf31f500f4c5fc3655901b1b90a79fac97540c5890a20ba"
    end
  end

  on_linux do
    if Hardware::CPU.arm?
      url "https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.1/sloth-terminal-linux-arm64.tar.gz"
      sha256 "24d6e3ea56ba01db45e996cb06c7e22a213d196ee1d5a3e4a991d9b953007463"
    else
      url "https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.1/sloth-terminal-linux-x64.tar.gz"
      sha256 "81834971b11b4c51da3d7e43cb45d6310f7c139e9d0a96a11b472b4a71d1e681"
    end
  end

  def install
    libexec.install Dir["bin/*"]
    bin.install_symlink libexec/"sloth"
    pkgshare.install "notices"
    generate_completions_from_executable(bin/"sloth", "completion", shells: [:bash, :zsh, :fish])
  end

  test do
    assert_equal "sloth #{version}", shell_output("#{bin}/sloth --version").strip
    assert_match "sloth endpoint", shell_output("#{bin}/sloth --help")
  end
end
