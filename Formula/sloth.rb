class Sloth < Formula
  desc "Animated terminal workbench for Unsloth and Studio"
  homepage "https://github.com/Diogenesoftoronto/sloth-terminal"
  version "0.2.0"
  license "MIT"

  on_macos do
    if Hardware::CPU.arm?
      url "https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.0/sloth-terminal-darwin-arm64.tar.gz"
      sha256 "8b483dfe2a45c088c2df1a8b25ba6b9a3ec81e502a8acbfbf14b7bf4ec7e62f6"
    else
      url "https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.0/sloth-terminal-darwin-x64.tar.gz"
      sha256 "f7f6dc2afe4ef4f3c58859d4f5e901743b599b3f0ca405e43596709a10b1a493"
    end
  end

  on_linux do
    if Hardware::CPU.arm?
      url "https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.0/sloth-terminal-linux-arm64.tar.gz"
      sha256 "f6036ae9fbb3564803a30e6bba0ef415b4d52b046fca183d3e6818810351ddab"
    else
      url "https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.0/sloth-terminal-linux-x64.tar.gz"
      sha256 "b5bc7493f90560cd1d3cfce55b402222fd1bfa311799dcf928b7f400e85bd983"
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
