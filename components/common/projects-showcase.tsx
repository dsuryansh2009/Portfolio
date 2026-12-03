"use client";

import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { ExternalLink } from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { useEffect, useRef, useState } from "react";

const CreaseFlyer = dynamic(() => import("./crease-flyer"), { ssr: false });

function LazyCreaseFlyer(props: any) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  return (
    <div ref={ref} className="w-full h-full">
      {near ? <CreaseFlyer {...props} /> : null}
    </div>
  );
}

const ProjectCard = ({
  project,
  deferWebGL = false,
}: {
  project: any;
  index: number;
  deferWebGL?: boolean;
}) => {
  return (
    <motion.article
      className="group relative flex flex-col md:flex-row items-center gap-8 md:gap-16 w-full max-w-6xl mx-auto py-12 md:py-16 border-b border-white/5 last:border-0"
    >
      {/* Image Section */}
      <div 
        className="w-full md:w-1/2 overflow-hidden rounded-2xl relative aspect-[4/3] isolate"
        style={{ transform: 'translateZ(0)', clipPath: 'inset(0 round 1rem)' }}
        data-track={`project-preview-${project.id}`}
        data-track-label={`Project Preview: ${project.title}`}
        data-track-section="projects"
        data-track-type="interactive"
      >
        {!deferWebGL && (
          <LazyCreaseFlyer
            images={[
              {
                image: {
                  src: project.imageUrl,
                  alt: `${project.title} — ${project.description}`,
                },
              },
            ]}
            playback={{ play: "click", hold: 2.5, speed: 5, spin: 5 }}
            posterWidth={1024}
            posterHeight={768}
            style={{ borderRadius: 'inherit' }}
          />
        )}
      </div>

      {/* Content Section */}
      <div className="w-full md:w-1/2 flex flex-col items-start text-left space-y-6">
        <div className="space-y-2">
          <h3 className={`text-2xl sm:text-3xl md:text-5xl font-medium tracking-tight text-white transition-colors duration-500 ${
            project.title === "Neo Brutalist Web" 
              ? "group-hover:text-[#b88484]" 
              : "group-hover:text-[#84b897]"
          }`}>
            {project.title}
          </h3>
        </div>

        <p className="text-white/50 text-lg leading-relaxed max-w-xl">
          {project.description}
        </p>

        <ul
          className="flex flex-wrap gap-2 pt-2 list-none m-0 p-0"
          aria-label={`Technologies used in ${project.title}`}
        >
          {project.tags.map((tag: string) => (
            <li
              key={tag}
              className="px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-white/70 text-sm font-medium backdrop-blur-sm"
            >
              {tag}
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-4 pt-4">
          {project.link && (
            <a
              href={project.link}
              target="_blank"
              rel="noopener noreferrer"
              data-track={`project-live-${project.id}`}
              data-track-label={`Project Live Site: ${project.title}`}
              data-track-section="projects"
              aria-label={`Live Site for ${project.title} (opens in new tab)`}
              className="flex items-center gap-2 px-5 py-3 rounded-full bg-white text-black font-medium hover:bg-[#84b897] transition-colors duration-300 text-sm md:text-base min-h-[44px]"
            >
              <span>Live Site</span>
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          )}
          {project.github && (
            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              data-track={`project-github-${project.id}`}
              data-track-label={`Project Source: ${project.title}`}
              data-track-section="projects"
              aria-label={`Source code for ${project.title} on GitHub (opens in new tab)`}
              className="flex items-center gap-2 px-5 py-3 rounded-full bg-white/10 border border-white/20 text-white font-medium hover:bg-white/20 transition-colors duration-300 backdrop-blur-sm text-sm md:text-base min-h-[44px]"
            >
              <FaGithub size={18} aria-hidden="true" />
              <span>Source</span>
            </a>
          )}
        </div>
      </div>
    </motion.article>
  );
};

export default function ProjectsShowcase({
  projects = [],
  deferWebGL = false,
}: {
  projects?: any[];
  deferWebGL?: boolean;
}) {
  return (
    <div className="w-full min-h-screen flex flex-col items-center justify-center py-16 md:py-24 px-4 sm:px-8 relative z-20">
      <div className="w-full max-w-7xl mx-auto relative flex flex-col justify-center">
        {/* Projects List */}
        <div className="flex flex-col w-full relative z-20">
          {projects.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={index}
              deferWebGL={deferWebGL}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
